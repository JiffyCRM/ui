import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

import type { EntityWithFields } from "./entity";
import type { Member, Organization, Permission, Role } from "./membership";
import type { UserProfile } from "./user";
import type { CrmRecord, FilterableField } from "./record";
import type { ProviderAccount } from "./identity-link";

// Orchestra client (strangler slice).
//
// Used only when ORCHESTRA_ADDR is set (see lib/orchestra-addr.ts); callers
// keep their direct domain-service clients as the default path. The coarse
// screen RPCs (GetOrganizationMembers/Roles/Permissions/Entities) are
// shaped by what the UI pages need — gate, fan-out, and best-effort
// capability/profile enrichment happen inside Orchestra — not 1:1 mirrors
// of domain RPCs. Orchestra forwards the session identity (x-user-id)
// unchanged; domain services still enforce permissions and validation.
// Responses use orchestra.v1 messages, normalized here to the same
// snake_case/ISO shapes the direct clients return, so BFF routes keep
// their existing payloads and error mapping (OrchestraError codes are
// re-wrapped as MembershipError/UserError at the branch sites).

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "orchestra",
  "v1",
  "orchestra.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

// proto-loader is configured with keepCase: false, so wire responses arrive
// camelCase with Timestamp objects ({ seconds, nanos }).
type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

// proto-loader represents google.protobuf.Struct as its wire shape:
// { fields: { [key]: { kind: "stringValue", stringValue: "..." } } }.
type ProtoValue = {
  kind?: string;
  nullValue?: string | number;
  numberValue?: number;
  stringValue?: string;
  boolValue?: boolean;
  structValue?: ProtoStruct;
  listValue?: { values?: ProtoValue[] };
};

type ProtoStruct = {
  fields?: Record<string, ProtoValue>;
};

// RecordData is a plain object of field values, matching the UI's record data shape.
type RecordData = Record<string, unknown>;

interface RawUserProfile {
  internalId?: string;
  name?: string;
  avatarUrl?: string;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
}

interface RawOrganization {
  organizationId?: string;
  name?: string;
  slug?: string;
  status?: string;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
}

type Callback<T> = (
  error: grpc.ServiceError | null,
  response?: T,
) => void;

interface RawRole {
  roleId?: string;
  organizationId?: string;
  name?: string;
  position?: number;
  isEveryone?: boolean;
  isDefault?: boolean;
  color?: string;
  hoist?: boolean;
  mentionable?: boolean;
  permissions?: string[];
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
}

interface RawMember {
  organizationId?: string;
  internalId?: string;
  status?: string;
  joinedAt?: RawTimestamp;
  roles?: RawRole[];
  highestPosition?: number;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
  name?: string;
  avatarUrl?: string;
}

interface RawPermission {
  permissionId?: string;
  code?: string;
  description?: string;
}

interface RawInvitation {
  invitationId?: string;
  organizationId?: string;
  invitedInternalId?: string;
  roles?: RawRole[];
  status?: string;
  invitedBy?: string;
  expiresAt?: RawTimestamp;
  createdAt?: RawTimestamp;
  acceptedAt?: RawTimestamp;
}

interface RawProviderAccount {
  id?: string;
  provider?: string;
  createdAt?: RawTimestamp;
}

interface RawRecord {
  id?: string;
  organizationId?: string;
  entityDefinitionId?: string;
  data?: ProtoStruct;
  ownerId?: string;
  creatorId?: string;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
}

interface RawFilterableField {
  name?: string;
  displayName?: string;
  fieldType?: string;
  operators?: string[];
  enumOptions?: string[];
  isSensitive?: boolean;
}

interface RawEntityDefinition {
  id?: string;
  organizationId?: string;
  name?: string;
  displayName?: string;
  description?: string;
  isDefault?: boolean;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
}

interface RawFieldDefinition {
  id?: string;
  entityId?: string;
  organizationId?: string;
  name?: string;
  displayName?: string;
  description?: string;
  fieldType?: string;
  isRequired?: boolean;
  isUnique?: boolean;
  isSensitive?: boolean;
  isDefault?: boolean;
  enumOptions?: string[];
  referenceEntityId?: string;
  sortOrder?: number;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
}

interface RawEntityWithFields {
  entity?: RawEntityDefinition;
  fields?: RawFieldDefinition[];
}

interface OrchestraServiceClient extends grpc.Client {
  getUserProfile: (
    request: { internalId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ profile?: RawUserProfile }>,
  ) => grpc.ClientUnaryCall;
  listMyOrganizations: (
    request: Record<string, never>,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ organizations?: RawOrganization[] }>,
  ) => grpc.ClientUnaryCall;
  getOrganizationMembers: (
    request: { organizationId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{
      members?: RawMember[];
      canManageMembers?: boolean;
      canAssignRoles?: boolean;
      currentUserId?: string;
    }>,
  ) => grpc.ClientUnaryCall;
  getOrganizationRoles: (
    request: { organizationId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ roles?: RawRole[]; canManageRoles?: boolean }>,
  ) => grpc.ClientUnaryCall;
  getOrganizationPermissions: (
    request: { organizationId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{
      permissions?: RawPermission[];
      effectivePermissions?: string[];
      hasEffectivePermissions?: boolean;
    }>,
  ) => grpc.ClientUnaryCall;
  getOrganizationEntities: (
    request: { organizationId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{
      entities?: RawEntityWithFields[];
      json?: string;
      canDeleteEntities?: boolean;
      canUpdateEntities?: boolean;
      canCreateRecords?: boolean;
    }>,
  ) => grpc.ClientUnaryCall;
  getOrganizationRecords: (
    request: {
      organizationId: string;
      entityDefinitionId: string;
      filters?: { field: string; op: string; value?: unknown }[];
      sort?: { field: string; direction: string }[];
      limit?: number;
      offset?: number;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{
      records?: RawRecord[];
      totalCount?: number;
      canUpdateRecords?: boolean;
      canDeleteRecords?: boolean;
    }>,
  ) => grpc.ClientUnaryCall;
  createRecord: (
    request: {
      organizationId: string;
      entityDefinitionId: string;
      data: ProtoStruct;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ record?: RawRecord }>,
  ) => grpc.ClientUnaryCall;
  getRecord: (
    request: { organizationId: string; recordId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ record?: RawRecord }>,
  ) => grpc.ClientUnaryCall;
  updateRecord: (
    request: {
      organizationId: string;
      recordId: string;
      data: ProtoStruct;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ record?: RawRecord }>,
  ) => grpc.ClientUnaryCall;
  deleteRecord: (
    request: { organizationId: string; recordId: string; isAgentic?: boolean },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<unknown>,
  ) => grpc.ClientUnaryCall;
  listFilterableFields: (
    request: { organizationId: string; entityDefinitionId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ fields?: RawFilterableField[] }>,
  ) => grpc.ClientUnaryCall;
  upsertUserProfile: (
    request: { name: string; avatarUrl: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ profile?: RawUserProfile }>,
  ) => grpc.ClientUnaryCall;
  deleteUserProfile: (
    request: Record<string, never>,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<unknown>,
  ) => grpc.ClientUnaryCall;
  ensureUser: (
    request: {
      provider: string;
      providerSubject: string;
      email: string;
      name: string;
      avatarUrl: string;
    },
    options: grpc.CallOptions,
    callback: Callback<{
      userId?: string;
      profileCreated?: boolean;
      profileExisted?: boolean;
    }>,
  ) => grpc.ClientUnaryCall;
  createOrganizationWithDefaults: (
    request: { name: string; slug: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ organization?: RawOrganization; seededEntityCount?: number }>,
  ) => grpc.ClientUnaryCall;
  listProviders: (
    request: Record<string, never>,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ providers?: RawProviderAccount[] }>,
  ) => grpc.ClientUnaryCall;
  createRole: (
    request: {
      organizationId: string;
      name: string;
      permissions: string[];
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ role?: RawRole }>,
  ) => grpc.ClientUnaryCall;
  updateRole: (
    request: {
      organizationId: string;
      roleId: string;
      name?: string;
      permissions?: string[];
      replacePermissions?: boolean;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ role?: RawRole }>,
  ) => grpc.ClientUnaryCall;
  deleteRole: (
    request: {
      organizationId: string;
      roleId: string;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<unknown>,
  ) => grpc.ClientUnaryCall;
  reorderRoles: (
    request: {
      organizationId: string;
      roleIds: string[];
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ roles?: RawRole[] }>,
  ) => grpc.ClientUnaryCall;
  assignRoles: (
    request: {
      organizationId: string;
      internalId: string;
      roleIds: string[];
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ member?: RawMember }>,
  ) => grpc.ClientUnaryCall;
  removeRoles: (
    request: {
      organizationId: string;
      internalId: string;
      roleIds: string[];
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ member?: RawMember }>,
  ) => grpc.ClientUnaryCall;
  removeMember: (
    request: {
      organizationId: string;
      internalId: string;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<unknown>,
  ) => grpc.ClientUnaryCall;
  createInvitation: (
    request: {
      organizationId: string;
      email: string;
      roleIds: string[];
      expiresInHours?: number;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ invitation?: RawInvitation; token?: string }>,
  ) => grpc.ClientUnaryCall;
  acceptInvitation: (
    request: {
      token: string;
      email?: string;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ member?: RawMember }>,
  ) => grpc.ClientUnaryCall;
  createEntity: (
    request: {
      organizationId: string;
      name: string;
      displayName: string;
      description: string;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ entity?: RawEntityDefinition }>,
  ) => grpc.ClientUnaryCall;
  updateEntity: (
    request: {
      organizationId: string;
      id: string;
      displayName?: string;
      description?: string;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ entity?: RawEntityDefinition }>,
  ) => grpc.ClientUnaryCall;
  deleteEntity: (
    request: {
      organizationId: string;
      id: string;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<unknown>,
  ) => grpc.ClientUnaryCall;
  createField: (
    request: {
      organizationId: string;
      entityId: string;
      name: string;
      displayName: string;
      description: string;
      fieldType: string;
      isRequired: boolean;
      isUnique: boolean;
      isSensitive: boolean;
      enumOptions: string[];
      referenceEntityId: string;
      sortOrder: number;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ field?: RawFieldDefinition }>,
  ) => grpc.ClientUnaryCall;
  updateField: (
    request: {
      organizationId: string;
      id: string;
      displayName?: string;
      description?: string;
      isRequired?: boolean;
      isUnique?: boolean;
      isSensitive?: boolean;
      enumOptions?: string[];
      sortOrder?: number;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ field?: RawFieldDefinition }>,
  ) => grpc.ClientUnaryCall;
  deleteField: (
    request: {
      organizationId: string;
      id: string;
      isAgentic?: boolean;
    },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<unknown>,
  ) => grpc.ClientUnaryCall;
  listEntities: (
    request: { organizationId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ entities?: RawEntityDefinition[] }>,
  ) => grpc.ClientUnaryCall;
  listFields: (
    request: { organizationId: string; entityId: string },
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<{ fields?: RawFieldDefinition[] }>,
  ) => grpc.ClientUnaryCall;
}

type OrchestraServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => OrchestraServiceClient;

export class OrchestraError extends Error {
  readonly grpcCode: grpc.status;
  readonly detail?: string;

  constructor(grpcCode: grpc.status, detail?: string) {
    super(
      detail
        ? `orchestra request failed with gRPC code ${grpcCode}: ${detail}`
        : `orchestra request failed with gRPC code ${grpcCode}`,
    );
    this.name = "OrchestraError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

/**
 * Call through Orchestra. orchestraAddr always resolves to localhost:50061
 * when ORCHESTRA_ADDR is unset, so this never throws for missing config.
 * Inputs: the resolved Orchestra address, the Orchestra call, and an error
 * mapper producing the domain error type. Output: the Orchestra call result.
 */
export async function callOrchestra<T>(
  orchestraAddr: string,
  fn: (addr: string) => Promise<T>,
  mapError: (grpcCode: number, detail?: string) => Error,
): Promise<T> {
  try {
    return await fn(orchestraAddr);
  } catch (error) {
    if (error instanceof OrchestraError) {
      throw mapError(error.grpcCode, error.detail);
    }
    throw error;
  }
}

let serviceConstructor: OrchestraServiceConstructor | undefined;
let cachedClient: { address: string; client: OrchestraServiceClient } | undefined;

function timestampToIso(timestamp: RawTimestamp): string {
  if (!timestamp) {
    return "";
  }
  const seconds = Number(timestamp.seconds ?? 0);
  const nanos = timestamp.nanos ?? 0;
  if (!seconds && !nanos) {
    return "";
  }
  return new Date(seconds * 1000 + Math.floor(nanos / 1_000_000)).toISOString();
}

function fromProtoValue(value: ProtoValue | undefined): unknown {
  if (!value) {
    return null;
  }
  switch (value.kind) {
    case "nullValue":
      return null;
    case "numberValue":
      return Number(value.numberValue ?? 0);
    case "boolValue":
      return Boolean(value.boolValue);
    case "stringValue":
      return value.stringValue ?? "";
    case "structValue":
      return fromProtoStruct(value.structValue);
    case "listValue":
      return (value.listValue?.values ?? []).map(fromProtoValue);
    default:
      if (value.stringValue !== undefined) return value.stringValue;
      if (value.numberValue !== undefined) return Number(value.numberValue);
      if (value.boolValue !== undefined) return Boolean(value.boolValue);
      if (value.structValue !== undefined) return fromProtoStruct(value.structValue);
      if (value.listValue !== undefined) {
        return (value.listValue.values ?? []).map(fromProtoValue);
      }
      return null;
  }
}

export function fromProtoStruct(data: ProtoStruct | undefined): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(data?.fields ?? {})) {
    result[key] = fromProtoValue(value);
  }
  return result;
}

function toProtoValue(value: unknown): ProtoValue {
  if (value === null || value === undefined) {
    return { nullValue: "NULL_VALUE" };
  }
  if (typeof value === "string") {
    return { stringValue: value };
  }
  if (typeof value === "number") {
    return { numberValue: value };
  }
  if (typeof value === "boolean") {
    return { boolValue: value };
  }
  if (Array.isArray(value)) {
    return { listValue: { values: value.map(toProtoValue) } };
  }
  if (typeof value === "object") {
    return { structValue: toProtoStruct(value as RecordData) };
  }
  return { stringValue: String(value) };
}

export function toProtoStruct(data: RecordData): ProtoStruct {
  const fields: Record<string, ProtoValue> = {};
  for (const [key, value] of Object.entries(data)) {
    fields[key] = toProtoValue(value);
  }
  return { fields };
}

function mapUserProfile(raw: RawUserProfile): UserProfile {
  return {
    internal_id: raw.internalId ?? "",
    name: raw.name ?? "",
    avatar_url: raw.avatarUrl ?? "",
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

function mapRole(raw: RawRole): Role {
  return {
    role_id: raw.roleId ?? "",
    organization_id: raw.organizationId ?? "",
    name: raw.name ?? "",
    position: raw.position ?? 0,
    is_everyone: raw.isEveryone ?? false,
    is_default: raw.isDefault ?? false,
    color: raw.color ?? "",
    hoist: raw.hoist ?? false,
    mentionable: raw.mentionable ?? false,
    permissions: raw.permissions ?? [],
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

/** Member as the members route returns it: membership fields + nullable profile name/avatar. */
export type OrganizationMember = Member & {
  name: string | null;
  avatar_url: string | null;
};

function mapMember(raw: RawMember): OrganizationMember {
  const base: Member = {
    organization_id: raw.organizationId ?? "",
    internal_id: raw.internalId ?? "",
    status: raw.status ?? "",
    joined_at: timestampToIso(raw.joinedAt),
    roles: (raw.roles ?? []).map(mapRole),
    highest_position: raw.highestPosition ?? 0,
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
  return {
    ...base,
    name: raw.name || null,
    avatar_url: raw.avatarUrl || null,
  };
}

function mapPermission(raw: RawPermission): Permission {
  return {
    permission_id: raw.permissionId ?? "",
    code: raw.code ?? "",
    description: raw.description ?? "",
  };
}

function mapEntityWithFields(raw: RawEntityWithFields): EntityWithFields {
  const entity = raw.entity;
  return {
    id: entity?.id ?? "",
    organization_id: entity?.organizationId ?? "",
    name: entity?.name ?? "",
    display_name: entity?.displayName ?? "",
    description: entity?.description ?? "",
    is_default: entity?.isDefault ?? false,
    created_at: timestampToIso(entity?.createdAt),
    updated_at: timestampToIso(entity?.updatedAt),
    fields: (raw.fields ?? []).map((field) => ({
      id: field.id ?? "",
      entity_id: field.entityId ?? "",
      organization_id: field.organizationId ?? "",
      name: field.name ?? "",
      display_name: field.displayName ?? "",
      description: field.description ?? "",
      field_type: field.fieldType ?? "",
      is_required: field.isRequired ?? false,
      is_unique: field.isUnique ?? false,
      is_sensitive: field.isSensitive ?? false,
      is_default: field.isDefault ?? false,
      enum_options: field.enumOptions ?? [],
      reference_entity_id: field.referenceEntityId ?? "",
      sort_order: field.sortOrder ?? 0,
      created_at: timestampToIso(field.createdAt),
      updated_at: timestampToIso(field.updatedAt),
    })),
  };
}

function mapOrganization(raw: RawOrganization): Organization {
  return {
    organization_id: raw.organizationId ?? "",
    name: raw.name ?? "",
    slug: raw.slug ?? "",
    status: raw.status ?? "",
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

function getServiceConstructor(): OrchestraServiceConstructor {
  if (serviceConstructor) {
    return serviceConstructor;
  }

  const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  const loaded = grpc.loadPackageDefinition(packageDefinition) as unknown as {
    orchestra?: {
      v1?: {
        OrchestraService?: OrchestraServiceConstructor;
      };
    };
  };
  const constructor = loaded.orchestra?.v1?.OrchestraService;
  if (!constructor) {
    throw new Error("OrchestraService was not found in the orchestra proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(address: string): OrchestraServiceClient {
  if (cachedClient && cachedClient.address === address) {
    return cachedClient.client;
  }
  const ServiceConstructor = getServiceConstructor();
  const client = new ServiceConstructor(
    address,
    grpc.credentials.createInsecure(),
  );
  cachedClient = { address, client };
  return client;
}

function callerMetadata(userId: string): grpc.Metadata {
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  return metadata;
}

/**
 * Fetch a profile through Orchestra. `callerId` becomes the forwarded
 * x-user-id; `targetId` is the profile to read (may differ from the caller,
 * matching the user service and member enrichment). Rejects with
 * OrchestraError; a missing profile surfaces as grpc.status.NOT_FOUND.
 */
export async function getUserProfileViaOrchestra(
  address: string,
  callerId: string,
  targetId: string,
): Promise<UserProfile> {
  const client = getClient(address);
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    client.getUserProfile(
      { internalId: targetId },
      callerMetadata(callerId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new OrchestraError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response?.profile;
        if (!raw?.internalId) {
          reject(new OrchestraError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapUserProfile(raw));
      },
    );
  });
}

/**
 * List the caller's organizations through Orchestra. Rejects with
 * OrchestraError carrying the downstream gRPC code unchanged.
 */
export async function listMyOrganizationsViaOrchestra(
  address: string,
  callerId: string,
): Promise<Organization[]> {
  const client = getClient(address);
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    client.listMyOrganizations(
      {},
      callerMetadata(callerId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new OrchestraError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        if (!response) {
          reject(new OrchestraError(grpc.status.INTERNAL));
          return;
        }
        resolve((response.organizations ?? []).map(mapOrganization));
      },
    );
  });
}

/**
 * Shared unary-call plumbing for the screen RPCs: deadline + caller
 * metadata in, OrchestraError (code preserved) out.
 * Inputs: address, caller id, and an invoker receiving (client,
 * metadata, options, callback). Output: the raw response, or a rejection.
 */
function callUnary<T>(
  address: string,
  callerId: string,
  invoke: (
    client: OrchestraServiceClient,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: Callback<T>,
  ) => grpc.ClientUnaryCall,
): Promise<T> {
  const client = getClient(address);
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  return new Promise((resolve, reject) => {
    invoke(client, callerMetadata(callerId), { deadline }, (error, response) => {
      if (error) {
        reject(new OrchestraError(error.code ?? grpc.status.UNKNOWN, error.details));
        return;
      }
      if (!response) {
        reject(new OrchestraError(grpc.status.INTERNAL));
        return;
      }
      resolve(response);
    });
  });
}

/**
 * Members screen through Orchestra (gate + fan-out + batched profiles
 * inside Orchestra). Returns exactly the payload the members BFF route
 * returns today. Rejects with OrchestraError (NotFound = org gate).
 */
export async function getOrganizationMembersViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
): Promise<{
  members: OrganizationMember[];
  canManageMembers: boolean;
  canAssignRoles: boolean;
  currentUserId: string;
}> {
  const raw = await callUnary<{
    members?: RawMember[];
    canManageMembers?: boolean;
    canAssignRoles?: boolean;
    currentUserId?: string;
  }>(address, callerId, (client, md, opts, cb) =>
    client.getOrganizationMembers({ organizationId }, md, opts, cb),
  );
  return {
    members: (raw.members ?? []).map(mapMember),
    canManageMembers: raw.canManageMembers ?? false,
    canAssignRoles: raw.canAssignRoles ?? false,
    currentUserId: raw.currentUserId ?? callerId,
  };
}

/**
 * Roles screen through Orchestra. Returns { roles, canManageRoles } as
 * the roles BFF route does. Rejects with OrchestraError.
 */
export async function getOrganizationRolesViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
): Promise<{ roles: Role[]; canManageRoles: boolean }> {
  const raw = await callUnary<{ roles?: RawRole[]; canManageRoles?: boolean }>(address, callerId, (client, md, opts, cb) =>
    client.getOrganizationRoles({ organizationId }, md, opts, cb),
  );
  return {
    roles: (raw.roles ?? []).map(mapRole),
    canManageRoles: raw.canManageRoles ?? false,
  };
}

/**
 * Permissions screen through Orchestra. Returns the route payload with
 * effectivePermissions null when the effective lookup failed inside
 * Orchestra (hasEffectivePermissions=false).
 */
export async function getOrganizationPermissionsViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
): Promise<{ permissions: Permission[]; effectivePermissions: string[] | null }> {
  const raw = await callUnary<{
    permissions?: RawPermission[];
    effectivePermissions?: string[];
    hasEffectivePermissions?: boolean;
  }>(address, callerId, (client, md, opts, cb) =>
    client.getOrganizationPermissions({ organizationId }, md, opts, cb),
  );
  return {
    permissions: (raw.permissions ?? []).map(mapPermission),
    effectivePermissions: raw.hasEffectivePermissions ? (raw.effectivePermissions ?? []) : null,
  };
}

/**
 * Entities screen through Orchestra. Returns flattened entities, the raw
 * JSON document (the route still strips createdBy before responding),
 * and capability flags from Orchestra's one batched check.
 */
export async function getOrganizationEntitiesViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
): Promise<{
  entities: EntityWithFields[];
  json: string;
  canDeleteEntities: boolean;
  canUpdateEntities: boolean;
  canCreateRecords: boolean;
}> {
  const raw = await callUnary<{
    entities?: RawEntityWithFields[];
    json?: string;
    canDeleteEntities?: boolean;
    canUpdateEntities?: boolean;
    canCreateRecords?: boolean;
  }>(address, callerId, (client, md, opts, cb) =>
    client.getOrganizationEntities({ organizationId }, md, opts, cb),
  );
  return {
    entities: (raw.entities ?? []).map(mapEntityWithFields),
    json: raw.json ?? "",
    canDeleteEntities: raw.canDeleteEntities ?? false,
    canUpdateEntities: raw.canUpdateEntities ?? false,
    canCreateRecords: raw.canCreateRecords ?? false,
  };
}

/**
 * Sign-in workflow through Orchestra: resolve-or-create the identity and
 * create the profile from the OAuth name/avatar only when none exists.
 * No x-user-id metadata is sent (there is no session user yet), matching
 * identity-link's own sign-in entry points. Rejects with OrchestraError.
 */
export async function ensureUserViaOrchestra(
  address: string,
  input: {
    provider: string;
    providerSubject: string;
    email: string;
    name?: string;
    avatarUrl?: string;
  },
): Promise<{ userId: string; profileCreated: boolean; profileExisted: boolean }> {
  const client = getClient(address);
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    client.ensureUser(
      {
        provider: input.provider,
        providerSubject: input.providerSubject,
        email: input.email,
        name: input.name ?? "",
        avatarUrl: input.avatarUrl ?? "",
      },
      { deadline },
      (error, response) => {
        if (error) {
          reject(new OrchestraError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        if (!response?.userId) {
          reject(new OrchestraError(grpc.status.INTERNAL));
          return;
        }
        resolve({
          userId: response.userId,
          profileCreated: response.profileCreated ?? false,
          profileExisted: response.profileExisted ?? false,
        });
      },
    );
  });
}

/**
 * Create-organization workflow through Orchestra: create + seed default
 * entities. Returns the created organization in UI shape (the seeded
 * count is not exposed by the BFF route today). Rejects with
 * OrchestraError; a seed failure after creation surfaces as the seed
 * leg's error code (org exists without defaults).
 */
export async function createOrganizationWithDefaultsViaOrchestra(
  address: string,
  callerId: string,
  input: { name: string; slug: string },
): Promise<Organization> {
  const raw = await callUnary<{ organization?: RawOrganization; seededEntityCount?: number }>(address, callerId, (client, md, opts, cb) =>
    client.createOrganizationWithDefaults({ name: input.name, slug: input.slug }, md, opts, cb),
  );
  if (!raw.organization?.organizationId) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapOrganization(raw.organization);
}

function mapRecord(raw: RawRecord): CrmRecord {
  return {
    id: raw.id ?? "",
    organization_id: raw.organizationId ?? "",
    entity_definition_id: raw.entityDefinitionId ?? "",
    data: raw.data ? fromProtoStruct(raw.data) : {},
    owner_id: raw.ownerId ?? "",
    creator_id: raw.creatorId ?? "",
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

function mapFilterableField(raw: RawFilterableField): FilterableField {
  return {
    name: raw.name ?? "",
    display_name: raw.displayName ?? "",
    field_type: raw.fieldType ?? "",
    operators: raw.operators ?? [],
    enum_options: raw.enumOptions ?? [],
    is_sensitive: raw.isSensitive ?? false,
  };
}

function mapProviderAccount(raw: RawProviderAccount): ProviderAccount {
  return {
    id: raw.id ?? "",
    provider: raw.provider ?? "",
    created_at: timestampToIso(raw.createdAt),
  };
}

function mapEntityDefinition(raw: RawEntityDefinition): {
  id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
} {
  return {
    id: raw.id ?? "",
    organization_id: raw.organizationId ?? "",
    name: raw.name ?? "",
    display_name: raw.displayName ?? "",
    description: raw.description ?? "",
    is_default: raw.isDefault ?? false,
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

function mapFieldDefinition(raw: RawFieldDefinition): {
  id: string;
  entity_id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description: string;
  field_type: string;
  is_required: boolean;
  is_unique: boolean;
  is_sensitive: boolean;
  is_default: boolean;
  enum_options: string[];
  reference_entity_id: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
} {
  return {
    id: raw.id ?? "",
    entity_id: raw.entityId ?? "",
    organization_id: raw.organizationId ?? "",
    name: raw.name ?? "",
    display_name: raw.displayName ?? "",
    description: raw.description ?? "",
    field_type: raw.fieldType ?? "",
    is_required: raw.isRequired ?? false,
    is_unique: raw.isUnique ?? false,
    is_sensitive: raw.isSensitive ?? false,
    is_default: raw.isDefault ?? false,
    enum_options: raw.enumOptions ?? [],
    reference_entity_id: raw.referenceEntityId ?? "",
    sort_order: raw.sortOrder ?? 0,
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

/**
 * Records list through Orchestra: gate + list records with filters/sort/
 * pagination + batched capability flags (canUpdate/canDelete) in one RPC.
 * Rejects with OrchestraError.
 */
export async function getOrganizationRecordsViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityDefinitionId: string,
  input: {
    filters?: { field: string; op: string; value?: unknown }[];
    sort?: { field: string; direction: string }[];
    limit?: number;
    offset?: number;
  },
): Promise<{
  records: CrmRecord[];
  totalCount: number;
  canUpdateRecords: boolean;
  canDeleteRecords: boolean;
}> {
  const raw = await callUnary<{
    records?: RawRecord[];
    totalCount?: number;
    canUpdateRecords?: boolean;
    canDeleteRecords?: boolean;
  }>(address, callerId, (client, md, opts, cb) =>
    client.getOrganizationRecords(
      {
        organizationId,
        entityDefinitionId,
        filters: input.filters ?? [],
        sort: input.sort ?? [],
        limit: input.limit ?? 50,
        offset: input.offset ?? 0,
      },
      md,
      opts,
      cb,
    ),
  );
  return {
    records: (raw.records ?? []).map(mapRecord),
    totalCount: Number(raw.totalCount ?? 0),
    canUpdateRecords: raw.canUpdateRecords ?? false,
    canDeleteRecords: raw.canDeleteRecords ?? false,
  };
}

/**
 * Create a record through Orchestra. Rejects with OrchestraError.
 */
export async function createRecordViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityDefinitionId: string,
  data: RecordData,
  isAgentic?: boolean,
): Promise<CrmRecord> {
  const raw = await callUnary<{ record?: RawRecord }>(address, callerId, (client, md, opts, cb) =>
    client.createRecord(
      { organizationId, entityDefinitionId, data: toProtoStruct(data), isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.record) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapRecord(raw.record);
}

/**
 * Fetch a single record through Orchestra. Rejects with OrchestraError.
 */
export async function getRecordViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  recordId: string,
): Promise<CrmRecord> {
  const raw = await callUnary<{ record?: RawRecord }>(address, callerId, (client, md, opts, cb) =>
    client.getRecord({ organizationId, recordId }, md, opts, cb),
  );
  if (!raw.record) {
    throw new OrchestraError(grpc.status.NOT_FOUND);
  }
  return mapRecord(raw.record);
}

/**
 * Update a record through Orchestra. Rejects with OrchestraError.
 */
export async function updateRecordViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  recordId: string,
  data: RecordData,
  isAgentic?: boolean,
): Promise<CrmRecord> {
  const raw = await callUnary<{ record?: RawRecord }>(address, callerId, (client, md, opts, cb) =>
    client.updateRecord(
      { organizationId, recordId, data: toProtoStruct(data), isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.record) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapRecord(raw.record);
}

/**
 * Delete a record through Orchestra. Rejects with OrchestraError.
 */
export async function deleteRecordViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  recordId: string,
  isAgentic?: boolean,
): Promise<void> {
  await callUnary<unknown>(address, callerId, (client, md, opts, cb) =>
    client.deleteRecord(
      { organizationId, recordId, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
}

/**
 * List filterable fields through Orchestra. Rejects with OrchestraError.
 */
export async function listFilterableFieldsViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityDefinitionId: string,
): Promise<FilterableField[]> {
  const raw = await callUnary<{ fields?: RawFilterableField[] }>(address, callerId, (client, md, opts, cb) =>
    client.listFilterableFields({ organizationId, entityDefinitionId }, md, opts, cb),
  );
  return (raw.fields ?? []).map(mapFilterableField);
}

/**
 * Upsert the caller's own profile through Orchestra. Rejects with
 * OrchestraError; a missing profile surfaces as NOT_FOUND.
 */
export async function upsertUserProfileViaOrchestra(
  address: string,
  callerId: string,
  input: { name: string; avatarUrl?: string },
): Promise<UserProfile> {
  const raw = await callUnary<{ profile?: RawUserProfile }>(address, callerId, (client, md, opts, cb) =>
    client.upsertUserProfile({ name: input.name, avatarUrl: input.avatarUrl ?? "" }, md, opts, cb),
  );
  if (!raw.profile?.internalId) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapUserProfile(raw.profile);
}

/**
 * Delete the caller's own profile through Orchestra. Rejects with
 * OrchestraError; NOT_FOUND is an acceptable outcome (already deleted).
 */
export async function deleteUserProfileViaOrchestra(
  address: string,
  callerId: string,
): Promise<void> {
  await callUnary<unknown>(address, callerId, (client, md, opts, cb) =>
    client.deleteUserProfile({}, md, opts, cb),
  );
}

/**
 * List the caller's linked OAuth provider accounts through Orchestra.
 * Rejects with OrchestraError.
 */
export async function listProvidersViaOrchestra(
  address: string,
  callerId: string,
): Promise<ProviderAccount[]> {
  const raw = await callUnary<{ providers?: RawProviderAccount[] }>(address, callerId, (client, md, opts, cb) =>
    client.listProviders({}, md, opts, cb),
  );
  return (raw.providers ?? []).map(mapProviderAccount);
}

function mapInvitation(raw: RawInvitation): Invitation {
  return {
    invitation_id: raw.invitationId ?? "",
    organization_id: raw.organizationId ?? "",
    invited_internal_id: raw.invitedInternalId ?? "",
    roles: (raw.roles ?? []).map(mapRole),
    status: raw.status ?? "",
    invited_by: raw.invitedBy ?? "",
    expires_at: timestampToIso(raw.expiresAt),
    created_at: timestampToIso(raw.createdAt),
    accepted_at: timestampToIso(raw.acceptedAt),
  };
}

// Import Invitation type locally to avoid circular import issues.
type Invitation = {
  invitation_id: string;
  organization_id: string;
  invited_internal_id: string;
  roles: Role[];
  status: string;
  invited_by: string;
  expires_at: string;
  created_at: string;
  accepted_at: string;
};

/**
 * Create a role through Orchestra. Rejects with OrchestraError.
 */
export async function createRoleViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  input: { name: string; permissions: string[]; isAgentic?: boolean },
): Promise<Role> {
  const raw = await callUnary<{ role?: RawRole }>(address, callerId, (client, md, opts, cb) =>
    client.createRole(
      {
        organizationId: organizationId,
        name: input.name,
        permissions: input.permissions,
        isAgentic: input.isAgentic ?? false,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.role?.roleId) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapRole(raw.role);
}

/**
 * Update a role through Orchestra. Rejects with OrchestraError.
 */
export async function updateRoleViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  roleId: string,
  input: { name?: string; permissions?: string[]; replacePermissions?: boolean; isAgentic?: boolean },
): Promise<Role> {
  const raw = await callUnary<{ role?: RawRole }>(address, callerId, (client, md, opts, cb) =>
    client.updateRole(
      {
        organizationId: organizationId,
        roleId: roleId,
        name: input.name,
        permissions: input.permissions,
        replacePermissions: input.replacePermissions ?? false,
        isAgentic: input.isAgentic ?? false,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.role?.roleId) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapRole(raw.role);
}

/**
 * Delete a role through Orchestra. Rejects with OrchestraError.
 */
export async function deleteRoleViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  roleId: string,
  isAgentic?: boolean,
): Promise<void> {
  await callUnary<unknown>(address, callerId, (client, md, opts, cb) =>
    client.deleteRole(
      { organizationId, roleId, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
}

/**
 * Reorder roles through Orchestra. Rejects with OrchestraError.
 */
export async function reorderRolesViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  roleIds: string[],
  isAgentic?: boolean,
): Promise<Role[]> {
  const raw = await callUnary<{ roles?: RawRole[] }>(address, callerId, (client, md, opts, cb) =>
    client.reorderRoles(
      { organizationId, roleIds, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
  return (raw.roles ?? []).map(mapRole);
}

/**
 * Assign roles to a member through Orchestra. Rejects with OrchestraError.
 */
export async function assignRolesViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  internalId: string,
  roleIds: string[],
  isAgentic?: boolean,
): Promise<{ organization_id: string; internal_id: string; roles: Role[] }> {
  const raw = await callUnary<{ member?: RawMember }>(address, callerId, (client, md, opts, cb) =>
    client.assignRoles(
      { organizationId, internalId, roleIds, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.member) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return {
    organization_id: raw.member.organizationId ?? "",
    internal_id: raw.member.internalId ?? "",
    roles: (raw.member.roles ?? []).map(mapRole),
  };
}

/**
 * Remove roles from a member through Orchestra. Rejects with OrchestraError.
 */
export async function removeRolesViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  internalId: string,
  roleIds: string[],
  isAgentic?: boolean,
): Promise<{ organization_id: string; internal_id: string; roles: Role[] }> {
  const raw = await callUnary<{ member?: RawMember }>(address, callerId, (client, md, opts, cb) =>
    client.removeRoles(
      { organizationId, internalId, roleIds, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.member) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return {
    organization_id: raw.member.organizationId ?? "",
    internal_id: raw.member.internalId ?? "",
    roles: (raw.member.roles ?? []).map(mapRole),
  };
}

/**
 * Remove a member from an organization through Orchestra. Rejects with OrchestraError.
 */
export async function removeMemberViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  internalId: string,
  isAgentic?: boolean,
): Promise<void> {
  await callUnary<unknown>(address, callerId, (client, md, opts, cb) =>
    client.removeMember(
      { organizationId, internalId, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
}

/**
 * Create an invitation through Orchestra. Rejects with OrchestraError.
 */
export async function createInvitationViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  input: { email: string; roleIds: string[]; expiresInHours?: number },
): Promise<{ invitation: Invitation; token: string }> {
  const raw = await callUnary<{ invitation?: RawInvitation; token?: string }>(address, callerId, (client, md, opts, cb) =>
    client.createInvitation(
      {
        organizationId: organizationId,
        email: input.email,
        roleIds: input.roleIds,
        expiresInHours: input.expiresInHours ?? 0,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.invitation?.invitationId) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return {
    invitation: mapInvitation(raw.invitation),
    token: raw.token ?? "",
  };
}

/**
 * Accept an invitation through Orchestra. Rejects with OrchestraError.
 */
export async function acceptInvitationViaOrchestra(
  address: string,
  callerId: string,
  input: { token: string; email?: string },
): Promise<{ organization_id: string; internal_id: string; roles: Role[] }> {
  const raw = await callUnary<{ member?: RawMember }>(address, callerId, (client, md, opts, cb) =>
    client.acceptInvitation(
      { token: input.token, email: input.email ?? "" },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.member) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return {
    organization_id: raw.member.organizationId ?? "",
    internal_id: raw.member.internalId ?? "",
    roles: (raw.member.roles ?? []).map(mapRole),
  };
}

/**
 * Create an entity through Orchestra. Rejects with OrchestraError.
 */
export async function createEntityViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  input: { name: string; displayName: string; description: string; isAgentic?: boolean },
): Promise<{ id: string; organization_id: string; name: string; display_name: string; description: string; is_default: boolean; created_at: string; updated_at: string }> {
  const raw = await callUnary<{ entity?: RawEntityDefinition }>(address, callerId, (client, md, opts, cb) =>
    client.createEntity(
      {
        organizationId: organizationId,
        name: input.name,
        displayName: input.displayName,
        description: input.description,
        isAgentic: input.isAgentic ?? false,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.entity?.id) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapEntityDefinition(raw.entity);
}

/**
 * Update an entity through Orchestra. Rejects with OrchestraError.
 */
export async function updateEntityViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityId: string,
  input: { displayName?: string; description?: string; isAgentic?: boolean },
): Promise<{ id: string; organization_id: string; name: string; display_name: string; description: string; is_default: boolean; created_at: string; updated_at: string }> {
  const raw = await callUnary<{ entity?: RawEntityDefinition }>(address, callerId, (client, md, opts, cb) =>
    client.updateEntity(
      {
        organizationId: organizationId,
        id: entityId,
        displayName: input.displayName,
        description: input.description,
        isAgentic: input.isAgentic ?? false,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.entity?.id) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapEntityDefinition(raw.entity);
}

/**
 * Delete an entity through Orchestra. Rejects with OrchestraError.
 */
export async function deleteEntityViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityId: string,
  isAgentic?: boolean,
): Promise<void> {
  await callUnary<unknown>(address, callerId, (client, md, opts, cb) =>
    client.deleteEntity(
      { organizationId, id: entityId, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
}

/**
 * Create a field through Orchestra. Rejects with OrchestraError.
 */
export async function createFieldViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityId: string,
  input: {
    name: string;
    displayName: string;
    description: string;
    fieldType: string;
    isRequired: boolean;
    isUnique: boolean;
    isSensitive: boolean;
    enumOptions: string[];
    referenceEntityId: string;
    sortOrder: number;
    isAgentic?: boolean;
  },
): Promise<{ id: string; entity_id: string; organization_id: string; name: string; display_name: string; description: string; field_type: string; is_required: boolean; is_unique: boolean; is_sensitive: boolean; is_default: boolean; enum_options: string[]; reference_entity_id: string; sort_order: number; created_at: string; updated_at: string }> {
  const raw = await callUnary<{ field?: RawFieldDefinition }>(address, callerId, (client, md, opts, cb) =>
    client.createField(
      {
        organizationId: organizationId,
        entityId: entityId,
        name: input.name,
        displayName: input.displayName,
        description: input.description,
        fieldType: input.fieldType,
        isRequired: input.isRequired,
        isUnique: input.isUnique,
        isSensitive: input.isSensitive,
        enumOptions: input.enumOptions,
        referenceEntityId: input.referenceEntityId,
        sortOrder: input.sortOrder,
        isAgentic: input.isAgentic ?? false,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.field?.id) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapFieldDefinition(raw.field);
}

/**
 * Update a field through Orchestra. Rejects with OrchestraError.
 */
export async function updateFieldViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  fieldId: string,
  input: {
    displayName?: string;
    description?: string;
    isRequired?: boolean;
    isUnique?: boolean;
    isSensitive?: boolean;
    enumOptions?: string[];
    sortOrder?: number;
    isAgentic?: boolean;
  },
): Promise<{ id: string; entity_id: string; organization_id: string; name: string; display_name: string; description: string; field_type: string; is_required: boolean; is_unique: boolean; is_sensitive: boolean; is_default: boolean; enum_options: string[]; reference_entity_id: string; sort_order: number; created_at: string; updated_at: string }> {
  const raw = await callUnary<{ field?: RawFieldDefinition }>(address, callerId, (client, md, opts, cb) =>
    client.updateField(
      {
        organizationId: organizationId,
        id: fieldId,
        displayName: input.displayName,
        description: input.description,
        isRequired: input.isRequired,
        isUnique: input.isUnique,
        isSensitive: input.isSensitive,
        enumOptions: input.enumOptions,
        sortOrder: input.sortOrder,
        isAgentic: input.isAgentic ?? false,
      },
      md,
      opts,
      cb,
    ),
  );
  if (!raw.field?.id) {
    throw new OrchestraError(grpc.status.INTERNAL);
  }
  return mapFieldDefinition(raw.field);
}

/**
 * Delete a field through Orchestra. Rejects with OrchestraError.
 */
export async function deleteFieldViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  fieldId: string,
  isAgentic?: boolean,
): Promise<void> {
  await callUnary<unknown>(address, callerId, (client, md, opts, cb) =>
    client.deleteField(
      { organizationId, id: fieldId, isAgentic: isAgentic ?? false },
      md,
      opts,
      cb,
    ),
  );
}

/**
 * List entity definitions through Orchestra. Rejects with OrchestraError.
 */
export async function listEntitiesViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
): Promise<{ id: string; organization_id: string; name: string; display_name: string; description: string; is_default: boolean; created_at: string; updated_at: string }[]> {
  const raw = await callUnary<{ entities?: RawEntityDefinition[] }>(address, callerId, (client, md, opts, cb) =>
    client.listEntities({ organizationId }, md, opts, cb),
  );
  return (raw.entities ?? []).map(mapEntityDefinition);
}

/**
 * List field definitions for one entity through Orchestra. Rejects with OrchestraError.
 */
export async function listFieldsViaOrchestra(
  address: string,
  callerId: string,
  organizationId: string,
  entityId: string,
): Promise<{ id: string; entity_id: string; organization_id: string; name: string; display_name: string; description: string; field_type: string; is_required: boolean; is_unique: boolean; is_sensitive: boolean; is_default: boolean; enum_options: string[]; reference_entity_id: string; sort_order: number; created_at: string; updated_at: string }[]> {
  const raw = await callUnary<{ fields?: RawFieldDefinition[] }>(address, callerId, (client, md, opts, cb) =>
    client.listFields({ organizationId, entityId }, md, opts, cb),
  );
  return (raw.fields ?? []).map(mapFieldDefinition);
}
