import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

export type AgentHealthResponse = {
  status: string;
  version: string;
};

export type EntityDefinition = {
  id: string;
  organization_id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
};

export type FieldDefinition = {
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
};

export type AgentRecord = {
  id: string;
  organization_id: string;
  entity_definition_id: string;
  data: Record<string, unknown>;
  owner_id: string;
  creator_id: string;
  created_at: string;
  updated_at: string;
};

export type Filter = {
  field: string;
  op: string;
  value: unknown;
};

export type Sort = {
  field: string;
  direction: string;
};

export type FilterableField = {
  name: string;
  display_name: string;
  field_type: string;
  operators: string[];
  enum_options: string[];
  is_sensitive: boolean;
};

export type SortableField = {
  name: string;
  display_name: string;
  field_type: string;
};

export type Organization = {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type Role = {
  role_id: string;
  organization_id: string;
  name: string;
  position: number;
  is_everyone: boolean;
  is_default: boolean;
  color: string;
  hoist: boolean;
  mentionable: boolean;
  permissions: string[];
  created_at: string;
  updated_at: string;
};

export type Member = {
  organization_id: string;
  internal_id: string;
  status: string;
  joined_at: string;
  roles: Role[];
  highest_position: number;
  created_at: string;
  updated_at: string;
};

export type EffectivePermissions = {
  organization_id: string;
  internal_id: string;
  permissions: string[];
};

// Request/Response types (matching proto field names)
export type ListEntitiesRequest = { organization_id: string };
export type ListEntitiesResponse = { entities: EntityDefinition[] };
export type GetEntityRequest = { organization_id: string; id: string };
export type GetEntityResponse = { entity: EntityDefinition };

export type ListFieldsRequest = { organization_id: string; entity_id: string };
export type ListFieldsResponse = { fields: FieldDefinition[] };
export type GetFieldRequest = { organization_id: string; id: string };
export type GetFieldResponse = { field: FieldDefinition };

export type ListRecordsRequest = {
  organization_id: string;
  entity_definition_id: string;
  entity_name?: string;
  filters?: Filter[];
  sort?: Sort[];
  limit: number;
  offset: number;
};
export type ListRecordsResponse = { records: AgentRecord[]; total_count: number };
export type GetRecordRequest = { organization_id: string; record_id: string };
export type GetRecordResponse = { record: AgentRecord };

export type ListFilterableFieldsRequest = {
  organization_id: string;
  entity_definition_id: string;
  entity_name?: string;
};
export type ListFilterableFieldsResponse = { fields: FilterableField[] };

export type ListSortableFieldsRequest = {
  organization_id: string;
  entity_definition_id: string;
  entity_name?: string;
};
export type ListSortableFieldsResponse = { fields: SortableField[] };

export type ListMyOrganizationsRequest = Record<string, never>;
export type ListMyOrganizationsResponse = { organizations: Organization[] };

export type GetMemberRequest = { organization_id: string; internal_id: string };
export type GetMemberResponse = { member: Member };

export type GetEffectivePermissionsRequest = {
  organization_id: string;
  internal_id?: string;
};
export type GetEffectivePermissionsResponse = { permissions: EffectivePermissions };

export type HealthRequest = Record<string, never>;
export type HealthResponse = { status: string; version: string };

// Raw types for protobuf conversion
type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

interface RawEntityDefinition {
  id?: string;
  organization_id?: string;
  name?: string;
  display_name?: string;
  description?: string;
  is_default?: boolean;
  created_at?: RawTimestamp;
  updated_at?: RawTimestamp;
}

interface RawFieldDefinition {
  id?: string;
  entity_id?: string;
  organization_id?: string;
  name?: string;
  display_name?: string;
  description?: string;
  field_type?: string;
  is_required?: boolean;
  is_unique?: boolean;
  is_sensitive?: boolean;
  is_default?: boolean;
  enum_options?: string[];
  reference_entity_id?: string;
  sort_order?: number;
  created_at?: RawTimestamp;
  updated_at?: RawTimestamp;
}

interface RawRecord {
  id?: string;
  organization_id?: string;
  entity_definition_id?: string;
  data?: Record<string, unknown>;
  owner_id?: string;
  creator_id?: string;
  created_at?: RawTimestamp;
  updated_at?: RawTimestamp;
}

interface RawFilterableField {
  name?: string;
  display_name?: string;
  field_type?: string;
  operators?: string[];
  enum_options?: string[];
  is_sensitive?: boolean;
}

interface RawSortableField {
  name?: string;
  display_name?: string;
  field_type?: string;
}

interface RawOrganization {
  organization_id?: string;
  name?: string;
  slug?: string;
  status?: string;
  created_at?: RawTimestamp;
  updated_at?: RawTimestamp;
}

interface RawRole {
  role_id?: string;
  organization_id?: string;
  name?: string;
  position?: number;
  is_everyone?: boolean;
  is_default?: boolean;
  color?: string;
  hoist?: boolean;
  mentionable?: boolean;
  permissions?: string[];
  created_at?: RawTimestamp;
  updated_at?: RawTimestamp;
}

interface RawMember {
  organization_id?: string;
  internal_id?: string;
  status?: string;
  joined_at?: RawTimestamp;
  roles?: RawRole[];
  highest_position?: number;
  created_at?: RawTimestamp;
  updated_at?: RawTimestamp;
}

interface RawEffectivePermissions {
  organization_id?: string;
  internal_id?: string;
  permissions?: string[];
}

interface RawHealthResponse {
  status?: string;
  version?: string;
}

function timestampToIso(timestamp: RawTimestamp): string {
  if (!timestamp) return "";
  const seconds = Number(timestamp.seconds ?? 0);
  const nanos = timestamp.nanos ?? 0;
  if (!seconds && !nanos) return "";
  return new Date(seconds * 1000 + Math.floor(nanos / 1_000_000)).toISOString();
}

function mapEntityDefinition(raw: RawEntityDefinition): EntityDefinition {
  return {
    id: raw.id ?? "",
    organization_id: raw.organization_id ?? "",
    name: raw.name ?? "",
    display_name: raw.display_name ?? "",
    description: raw.description ?? "",
    is_default: raw.is_default ?? false,
    created_at: timestampToIso(raw.created_at),
    updated_at: timestampToIso(raw.updated_at),
  };
}

function mapFieldDefinition(raw: RawFieldDefinition): FieldDefinition {
  return {
    id: raw.id ?? "",
    entity_id: raw.entity_id ?? "",
    organization_id: raw.organization_id ?? "",
    name: raw.name ?? "",
    display_name: raw.display_name ?? "",
    description: raw.description ?? "",
    field_type: raw.field_type ?? "",
    is_required: raw.is_required ?? false,
    is_unique: raw.is_unique ?? false,
    is_sensitive: raw.is_sensitive ?? false,
    is_default: raw.is_default ?? false,
    enum_options: raw.enum_options ?? [],
    reference_entity_id: raw.reference_entity_id ?? "",
    sort_order: raw.sort_order ?? 0,
    created_at: timestampToIso(raw.created_at),
    updated_at: timestampToIso(raw.updated_at),
  };
}

function mapRecord(raw: RawRecord): AgentRecord {
  return {
    id: raw.id ?? "",
    organization_id: raw.organization_id ?? "",
    entity_definition_id: raw.entity_definition_id ?? "",
    data: raw.data ?? {},
    owner_id: raw.owner_id ?? "",
    creator_id: raw.creator_id ?? "",
    created_at: timestampToIso(raw.created_at),
    updated_at: timestampToIso(raw.updated_at),
  };
}

function mapOrganization(raw: RawOrganization): Organization {
  return {
    organization_id: raw.organization_id ?? "",
    name: raw.name ?? "",
    slug: raw.slug ?? "",
    status: raw.status ?? "",
    created_at: timestampToIso(raw.created_at),
    updated_at: timestampToIso(raw.updated_at),
  };
}

function mapRole(raw: RawRole): Role {
  return {
    role_id: raw.role_id ?? "",
    organization_id: raw.organization_id ?? "",
    name: raw.name ?? "",
    position: raw.position ?? 0,
    is_everyone: raw.is_everyone ?? false,
    is_default: raw.is_default ?? false,
    color: raw.color ?? "",
    hoist: raw.hoist ?? false,
    mentionable: raw.mentionable ?? false,
    permissions: raw.permissions ?? [],
    created_at: timestampToIso(raw.created_at),
    updated_at: timestampToIso(raw.updated_at),
  };
}

function mapMember(raw: RawMember): Member {
  return {
    organization_id: raw.organization_id ?? "",
    internal_id: raw.internal_id ?? "",
    status: raw.status ?? "",
    joined_at: timestampToIso(raw.joined_at),
    roles: (raw.roles ?? []).map(mapRole),
    highest_position: raw.highest_position ?? 0,
    created_at: timestampToIso(raw.created_at),
    updated_at: timestampToIso(raw.updated_at),
  };
}

function mapEffectivePermissions(raw: RawEffectivePermissions): EffectivePermissions {
  return {
    organization_id: raw.organization_id ?? "",
    internal_id: raw.internal_id ?? "",
    permissions: raw.permissions ?? [],
  };
}

function mapHealthResponse(raw: RawHealthResponse): HealthResponse {
  return {
    status: raw.status ?? "",
    version: raw.version ?? "",
  };
}

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "agent",
  "v1",
  "agent.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: AgentServiceConstructor | undefined;
let client: AgentServiceClient | undefined;

export class AgentError extends Error {
  readonly grpcCode: grpc.status;

  constructor(grpcCode: grpc.status, detail?: string) {
    super(
      detail
        ? `agent request failed with gRPC code ${grpcCode}: ${detail}`
        : `agent request failed with gRPC code ${grpcCode}`,
    );
    this.name = "AgentError";
    this.grpcCode = grpcCode;
  }
}

type AgentCallback<T> = (
  error: grpc.ServiceError | null,
  response?: T,
) => void;

type HealthMethod = (
  request: HealthRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<HealthResponse>,
) => grpc.ClientUnaryCall;

type ListEntitiesMethod = (
  request: ListEntitiesRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ entities?: RawEntityDefinition[] }>,
) => grpc.ClientUnaryCall;

type GetEntityMethod = (
  request: GetEntityRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ entity?: RawEntityDefinition }>,
) => grpc.ClientUnaryCall;

type ListFieldsMethod = (
  request: ListFieldsRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ fields?: RawFieldDefinition[] }>,
) => grpc.ClientUnaryCall;

type GetFieldMethod = (
  request: GetFieldRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ field?: RawFieldDefinition }>,
) => grpc.ClientUnaryCall;

type ListRecordsMethod = (
  request: ListRecordsRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ records?: RawRecord[]; total_count?: number }>,
) => grpc.ClientUnaryCall;

type GetRecordMethod = (
  request: GetRecordRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ record?: RawRecord }>,
) => grpc.ClientUnaryCall;

type ListFilterableFieldsMethod = (
  request: ListFilterableFieldsRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ fields?: RawFilterableField[] }>,
) => grpc.ClientUnaryCall;

type ListSortableFieldsMethod = (
  request: ListSortableFieldsRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ fields?: RawSortableField[] }>,
) => grpc.ClientUnaryCall;

type ListMyOrganizationsMethod = (
  request: ListMyOrganizationsRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ organizations?: RawOrganization[] }>,
) => grpc.ClientUnaryCall;

type GetMemberMethod = (
  request: GetMemberRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ member?: RawMember }>,
) => grpc.ClientUnaryCall;

type GetEffectivePermissionsMethod = (
  request: GetEffectivePermissionsRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AgentCallback<{ permissions?: RawEffectivePermissions }>,
) => grpc.ClientUnaryCall;

interface AgentServiceClient extends grpc.Client {
  health: HealthMethod;
  listEntities: ListEntitiesMethod;
  getEntity: GetEntityMethod;
  listFields: ListFieldsMethod;
  getField: GetFieldMethod;
  listRecords: ListRecordsMethod;
  getRecord: GetRecordMethod;
  listFilterableFields: ListFilterableFieldsMethod;
  listSortableFields: ListSortableFieldsMethod;
  listMyOrganizations: ListMyOrganizationsMethod;
  getMember: GetMemberMethod;
  getEffectivePermissions: GetEffectivePermissionsMethod;
}

type AgentServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => AgentServiceClient;

function getServiceConstructor(): AgentServiceConstructor {
  if (serviceConstructor) return serviceConstructor;

  // Proto field names are snake_case; keep them unchanged so requests and
  // responses match the exported types in this module.
  const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: true,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
  });
  const loaded = grpc.loadPackageDefinition(packageDefinition) as unknown as {
    agent?: {
      v1?: {
        AgentService?: AgentServiceConstructor;
      };
    };
  };
  const constructor = loaded.agent?.v1?.AgentService;
  if (!constructor) {
    throw new Error("AgentService was not found in the agent proto");
  }
  serviceConstructor = constructor;
  return constructor;
}

function getClient(): AgentServiceClient {
  if (client) return client;
  const address = (process.env.AGENT_ADDR?.trim() || "127.0.0.1:50057").replace(/^localhost:/, "127.0.0.1:");
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

function callerMetadata(userId: string): grpc.Metadata {
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  return metadata;
}

function callerMetadataWithOrg(userId: string, organizationId: string): grpc.Metadata {
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  metadata.add("x-organization-id", organizationId);
  return metadata;
}

/** Health check (no auth required). */
export async function healthCheck(): Promise<HealthResponse> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.health(
      {},
      new grpc.Metadata(),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as RawHealthResponse | undefined;
        if (!raw) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapHealthResponse(raw));
      },
    );
  });
}

/** List entity definitions (requires entity.definition.read). */
export async function listEntities(
  userId: string,
  organizationId: string,
): Promise<EntityDefinition[]> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.listEntities(
      { organization_id: organizationId },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { entities?: RawEntityDefinition[] } | undefined;
        if (!raw?.entities) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(raw.entities.map(mapEntityDefinition));
      },
    );
  });
}

/** Get a single entity definition (requires entity.definition.read). */
export async function getEntity(
  userId: string,
  organizationId: string,
  id: string,
): Promise<EntityDefinition> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.getEntity(
      { organization_id: organizationId, id },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { entity?: RawEntityDefinition } | undefined;
        if (!raw?.entity) {
          reject(new AgentError(grpc.status.NOT_FOUND));
          return;
        }
        resolve(mapEntityDefinition(raw.entity));
      },
    );
  });
}

/** List field definitions for an entity (requires entity.field.read). */
export async function listFields(
  userId: string,
  organizationId: string,
  entityId: string,
): Promise<FieldDefinition[]> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.listFields(
      { organization_id: organizationId, entity_id: entityId },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { fields?: RawFieldDefinition[] } | undefined;
        if (!raw?.fields) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(raw.fields.map(mapFieldDefinition));
      },
    );
  });
}

/** Get a single field definition (requires entity.field.read). */
export async function getField(
  userId: string,
  organizationId: string,
  id: string,
): Promise<FieldDefinition> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.getField(
      { organization_id: organizationId, id },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { field?: RawFieldDefinition } | undefined;
        if (!raw?.field) {
          reject(new AgentError(grpc.status.NOT_FOUND));
          return;
        }
        resolve(mapFieldDefinition(raw.field));
      },
    );
  });
}

/** List records with filters and pagination (requires record.read). */
export async function listRecords(
  userId: string,
  organizationId: string,
  input: {
    entity_definition_id: string;
    entity_name?: string;
    filters?: Filter[];
    sort?: Sort[];
    limit: number;
    offset: number;
  },
): Promise<{ records: AgentRecord[]; total_count: number }> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.listRecords(
      {
        organization_id: organizationId,
        entity_definition_id: input.entity_definition_id,
        entity_name: input.entity_name,
        filters: input.filters,
        sort: input.sort,
        limit: input.limit,
        offset: input.offset,
      },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as {
          records?: RawRecord[];
          total_count?: number;
        } | undefined;
        if (!raw) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve({
          records: (raw.records ?? []).map(mapRecord),
          total_count: raw.total_count ?? 0,
        });
      },
    );
  });
}
 
function mapFilterableField(raw: RawFilterableField): FilterableField {
  return {
    name: raw.name ?? "",
    display_name: raw.display_name ?? "",
    field_type: raw.field_type ?? "",
    operators: raw.operators ?? [],
    enum_options: raw.enum_options ?? [],
    is_sensitive: raw.is_sensitive ?? false,
  };
}
 
function mapSortableField(raw: RawSortableField): SortableField {
  return {
    name: raw.name ?? "",
    display_name: raw.display_name ?? "",
    field_type: raw.field_type ?? "",
  };
}
 
/** Get a single record by ID (requires record.read). */
export async function getRecord(
  userId: string,
  organizationId: string,
  recordId: string,
): Promise<AgentRecord> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.getRecord(
      { organization_id: organizationId, record_id: recordId },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { record?: RawRecord } | undefined;
        if (!raw?.record) {
          reject(new AgentError(grpc.status.NOT_FOUND));
          return;
        }
        resolve(mapRecord(raw.record));
      },
    );
  });
}

/** List filterable fields for an entity (requires record.read). */
export async function listFilterableFields(
  userId: string,
  organizationId: string,
  input: { entity_definition_id: string; entity_name?: string },
): Promise<FilterableField[]> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.listFilterableFields(
      {
        organization_id: organizationId,
        entity_definition_id: input.entity_definition_id,
        entity_name: input.entity_name,
      },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { fields?: RawFilterableField[] } | undefined;
        if (!raw?.fields) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(raw.fields.map(mapFilterableField));
      },
    );
  });
}

/** List sortable fields for an entity (requires record.read). */
export async function listSortableFields(
  userId: string,
  organizationId: string,
  input: { entity_definition_id: string; entity_name?: string },
): Promise<SortableField[]> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.listSortableFields(
      {
        organization_id: organizationId,
        entity_definition_id: input.entity_definition_id,
        entity_name: input.entity_name,
      },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { fields?: RawSortableField[] } | undefined;
        if (!raw?.fields) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(raw.fields.map(mapSortableField));
      },
    );
  });
}

/** List organizations the user belongs to. */
export async function listMyOrganizations(userId: string): Promise<Organization[]> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.listMyOrganizations(
      {},
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { organizations?: RawOrganization[] } | undefined;
        if (!raw?.organizations) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(raw.organizations.map(mapOrganization));
      },
    );
  });
}

/** Get member info for a user in an organization (requires org.members.read). */
export async function getMember(
  userId: string,
  organizationId: string,
  internalId: string,
): Promise<Member> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.getMember(
      { organization_id: organizationId, internal_id: internalId },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { member?: RawMember } | undefined;
        if (!raw?.member) {
          reject(new AgentError(grpc.status.NOT_FOUND));
          return;
        }
        resolve(mapMember(raw.member));
      },
    );
  });
}

/** Get effective permissions for a user (requires org.members.read). */
export async function getEffectivePermissions(
  userId: string,
  organizationId: string,
  internalId?: string,
): Promise<EffectivePermissions> {
  const agentClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    agentClient.getEffectivePermissions(
      { organization_id: organizationId, internal_id: internalId },
      callerMetadataWithOrg(userId, organizationId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new AgentError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { permissions?: RawEffectivePermissions } | undefined;
        if (!raw?.permissions) {
          reject(new AgentError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapEffectivePermissions(raw.permissions));
      },
    );
  });
}