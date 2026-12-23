import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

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

// proto-loader is configured with keepCase: false and enums as strings, so
// wire responses arrive camelCase with FieldType enum names and Timestamp
// objects ({ seconds, nanos }). The types above use snake_case with ISO
// string timestamps and plain field-type labels, normalized here (same
// pattern as lib/membership.ts). created_by is deliberately not exposed.
type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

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

const FIELD_TYPE_LABELS: Record<string, string> = {
  FIELD_TYPE_TEXT: "text",
  FIELD_TYPE_NUMBER: "number",
  FIELD_TYPE_ENUM: "enum",
  FIELD_TYPE_BOOLEAN: "boolean",
  FIELD_TYPE_DATE: "date",
  FIELD_TYPE_DATETIME: "datetime",
  FIELD_TYPE_REFERENCE: "reference",
  FIELD_TYPE_EMAIL: "email",
  FIELD_TYPE_PHONE: "phone",
  FIELD_TYPE_URL: "url",
};

// Reverse mapping: display label -> proto enum name, for sending to the gRPC
// service. proto-loader with enums: String serializes enum fields as their
// enum names (e.g. "FIELD_TYPE_TEXT"), not display labels ("text").
const FIELD_TYPE_PROTO_NAMES: Record<string, string> = Object.fromEntries(
  Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => [v, k]),
);

// Reserved names live in a server-only-free module so the client-side entity
// dialogs can share them; re-exported here for the API routes.
export { FIELD_TYPE_NAMES } from "./field-types";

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

function mapEntityDefinition(raw: RawEntityDefinition): EntityDefinition {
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

function mapFieldDefinition(raw: RawFieldDefinition): FieldDefinition {
  return {
    id: raw.id ?? "",
    entity_id: raw.entityId ?? "",
    organization_id: raw.organizationId ?? "",
    name: raw.name ?? "",
    display_name: raw.displayName ?? "",
    description: raw.description ?? "",
    field_type: FIELD_TYPE_LABELS[raw.fieldType ?? ""] ?? (raw.fieldType ?? "").toLowerCase(),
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

type ListCallback<T> = (error: grpc.ServiceError | null, response?: T) => void;

type ListEntitiesMethod = (
  request: { organizationId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<{ entities?: EntityDefinition[] }>,
) => grpc.ClientUnaryCall;

type CreateEntityMethod = (
  request: {
    organizationId: string;
    name: string;
    displayName: string;
    description: string;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<{ entity?: RawEntityDefinition }>,
) => grpc.ClientUnaryCall;

type UpdateEntityMethod = (
  request: {
    organizationId: string;
    id: string;
    displayName?: string;
    description?: string;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<{ entity?: RawEntityDefinition }>,
) => grpc.ClientUnaryCall;

type DeleteEntityMethod = (
  request: { organizationId: string; id: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<unknown>,
) => grpc.ClientUnaryCall;

type ListFieldsMethod = (
  request: { organizationId: string; entityId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<{ fields?: FieldDefinition[] }>,
) => grpc.ClientUnaryCall;

type CreateFieldMethod = (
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
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<{ field?: RawFieldDefinition }>,
) => grpc.ClientUnaryCall;

type UpdateFieldMethod = (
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
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<{ field?: RawFieldDefinition }>,
) => grpc.ClientUnaryCall;

type DeleteFieldMethod = (
  request: { organizationId: string; id: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListCallback<unknown>,
) => grpc.ClientUnaryCall;

type GetOrganizationEntitiesJsonMethod = (
  request: { organizationId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (
    error: grpc.ServiceError | null,
    response?: { entities?: unknown[]; json?: string },
  ) => void,
) => grpc.ClientUnaryCall;

interface EntityServiceClient extends grpc.Client {
  listEntities: ListEntitiesMethod;
  createEntity: CreateEntityMethod;
  updateEntity: UpdateEntityMethod;
  deleteEntity: DeleteEntityMethod;
  listFields: ListFieldsMethod;
  createField: CreateFieldMethod;
  updateField: UpdateFieldMethod;
  deleteField: DeleteFieldMethod;
  getOrganizationEntitiesJson: GetOrganizationEntitiesJsonMethod;
}

type EntityServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => EntityServiceClient;

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "entity",
  "v1",
  "entity.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: EntityServiceConstructor | undefined;
let client: EntityServiceClient | undefined;

export class EntityError extends Error {
  readonly grpcCode: grpc.status;

  constructor(grpcCode: grpc.status, detail?: string) {
    super(
      detail
        ? `entity request failed with gRPC code ${grpcCode}: ${detail}`
        : `entity request failed with gRPC code ${grpcCode}`,
    );
    this.name = "EntityError";
    this.grpcCode = grpcCode;
  }
}

function getServiceConstructor(): EntityServiceConstructor {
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
    entity?: {
      v1?: {
        EntityService?: EntityServiceConstructor;
      };
    };
  };
  const constructor = loaded.entity?.v1?.EntityService;
  if (!constructor) {
    throw new Error("EntityService was not found in the entity proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): EntityServiceClient {
  if (client) {
    return client;
  }

  const address = (process.env.ENTITY_ADDR?.trim() || "127.0.0.1:50054").replace(/^localhost:/, "127.0.0.1:");
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

function callerMetadata(userId: string): grpc.Metadata {
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  return metadata;
}

/** List entity definitions for an organization (requires entity.definition.read). */
export async function listEntities(
  userId: string,
  organizationId: string,
): Promise<EntityDefinition[]> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.listEntities(
      { organizationId },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { entities?: RawEntityDefinition[] } | undefined;
        if (!raw) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve((raw.entities ?? []).map(mapEntityDefinition));
      },
    );
  });
}

/** List field definitions for one entity (requires entity.field.read). */
export async function listFields(
  userId: string,
  organizationId: string,
  entityId: string,
): Promise<FieldDefinition[]> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.listFields(
      { organizationId, entityId },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { fields?: RawFieldDefinition[] } | undefined;
        if (!raw) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve((raw.fields ?? []).map(mapFieldDefinition));
      },
    );
  });
}

/** Create a new entity definition (requires entity.definition.create). */
export async function createEntity(
  userId: string,
  organizationId: string,
  input: { name: string; displayName: string; description: string },
): Promise<EntityDefinition> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.createEntity(
      {
        organizationId,
        name: input.name,
        displayName: input.displayName,
        description: input.description,
      },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { entity?: RawEntityDefinition } | undefined;
        if (!raw?.entity) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapEntityDefinition(raw.entity));
      },
    );
  });
}

/**
 * Delete an entity definition. The entity service cascades the entity's
 * fields and nulls out references to it (requires entity.definition.delete).
 */
export async function deleteEntity(
  userId: string,
  organizationId: string,
  entityId: string,
): Promise<void> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.deleteEntity(
      { organizationId, id: entityId },
      callerMetadata(userId),
      { deadline },
      (error) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve();
      },
    );
  });
}

/**
 * Update an entity definition's display name and/or description (requires
 * entity.definition.update). The entity name (slug) is immutable. Default
 * entities reject description changes (the service locks their MCP
 * description); omit `description` to leave it untouched.
 */
export async function updateEntity(
  userId: string,
  organizationId: string,
  entityId: string,
  input: { displayName?: string; description?: string },
): Promise<EntityDefinition> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  const request: {
    organizationId: string;
    id: string;
    displayName?: string;
    description?: string;
  } = {
    organizationId,
    id: entityId,
  };
  if (input.displayName !== undefined) {
    request.displayName = input.displayName;
  }
  if (input.description !== undefined) {
    request.description = input.description;
  }

  return new Promise((resolve, reject) => {
    entityClient.updateEntity(
      request,
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { entity?: RawEntityDefinition } | undefined;
        if (!raw?.entity) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapEntityDefinition(raw.entity));
      },
    );
  });
}

/** Create a new field definition on an entity (requires entity.field.create). */
export async function createField(
  userId: string,
  organizationId: string,
  input: {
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
  },
): Promise<FieldDefinition> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.createField(
      {
        organizationId,
        entityId: input.entityId,
        name: input.name,
        displayName: input.displayName,
        description: input.description,
        fieldType: FIELD_TYPE_PROTO_NAMES[input.fieldType] ?? input.fieldType,
        isRequired: input.isRequired,
        isUnique: input.isUnique,
        isSensitive: input.isSensitive,
        enumOptions: input.enumOptions,
        referenceEntityId: input.referenceEntityId,
        sortOrder: input.sortOrder,
      },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { field?: RawFieldDefinition } | undefined;
        if (!raw?.field) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapFieldDefinition(raw.field));
      },
    );
  });
}

/**
 * Update a field's editable attributes (requires entity.field.update). The
 * field name, type, and reference target are immutable; omit keys to leave
 * them untouched. Default fields reject description changes (the service
 * locks their MCP description). `enumOptions` always replaces the field's
 * option list when provided.
 */
export async function updateField(
  userId: string,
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
  },
): Promise<FieldDefinition> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  const request: Parameters<UpdateFieldMethod>[0] = {
    organizationId,
    id: fieldId,
  };
  if (input.displayName !== undefined) {
    request.displayName = input.displayName;
  }
  if (input.description !== undefined) {
    request.description = input.description;
  }
  if (input.isRequired !== undefined) {
    request.isRequired = input.isRequired;
  }
  if (input.isUnique !== undefined) {
    request.isUnique = input.isUnique;
  }
  if (input.isSensitive !== undefined) {
    request.isSensitive = input.isSensitive;
  }
  if (input.enumOptions !== undefined) {
    request.enumOptions = input.enumOptions;
  }
  if (input.sortOrder !== undefined) {
    request.sortOrder = input.sortOrder;
  }

  return new Promise((resolve, reject) => {
    entityClient.updateField(
      request,
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { field?: RawFieldDefinition } | undefined;
        if (!raw?.field) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapFieldDefinition(raw.field));
      },
    );
  });
}

/** Delete a field definition (requires entity.field.delete). */
export async function deleteField(
  userId: string,
  organizationId: string,
  fieldId: string,
): Promise<void> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.deleteField(
      { organizationId, id: fieldId },
      callerMetadata(userId),
      { deadline },
      (error) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve();
      },
    );
  });
}

export type EntityWithFields = EntityDefinition & { fields: FieldDefinition[] };

/**
 * Fetch every entity definition for an organization together with its
 * fields, plus the same payload as a single protojson document string
 * returned by the entity service (GetOrganizationEntitiesJson).
 */
export async function getOrganizationEntitiesJson(
  userId: string,
  organizationId: string,
): Promise<{ entities: EntityWithFields[]; json: string }> {
  const entityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    entityClient.getOrganizationEntitiesJson(
      { organizationId },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new EntityError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as
          | {
              entities?: { entity?: RawEntityDefinition; fields?: RawFieldDefinition[] }[];
              json?: string;
            }
          | undefined;
        if (!raw) {
          reject(new EntityError(grpc.status.INTERNAL));
          return;
        }
        resolve({
          entities: (raw.entities ?? []).map((item) => ({
            ...mapEntityDefinition(item.entity ?? {}),
            fields: (item.fields ?? []).map(mapFieldDefinition),
          })),
          json: raw.json ?? "",
        });
      },
    );
  });
}
