import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

export type RecordData = Record<string, unknown>;

export type CrmRecord = {
  id: string;
  organization_id: string;
  entity_definition_id: string;
  data: RecordData;
  owner_id: string;
  creator_id: string;
  created_at: string;
  updated_at: string;
};

export type RecordFilter = {
  field: string;
  op: string;
  value?: unknown;
};

export type RecordSort = {
  field: string;
  direction: "asc" | "desc";
};

export type FilterableField = {
  name: string;
  display_name: string;
  field_type: string;
  operators: string[];
  enum_options: string[];
  is_sensitive: boolean;
};

export type ListRecordsInput = {
  entityDefinitionId: string;
  filters?: RecordFilter[];
  sort?: RecordSort[];
  limit?: number;
  offset?: number;
};

export type ListRecordsResult = {
  records: CrmRecord[];
  total_count: number;
};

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

type CreateRecordCallback = (
  error: grpc.ServiceError | null,
  response?: { record?: RawRecord },
) => void;

type ListRecordsCallback = (
  error: grpc.ServiceError | null,
  response?: { records?: RawRecord[]; totalCount?: number },
) => void;

type ListFilterableFieldsCallback = (
  error: grpc.ServiceError | null,
  response?: { fields?: RawFilterableField[] },
) => void;

type CreateRecordMethod = (
  request: {
    organizationId: string;
    entityDefinitionId: string;
    data: ProtoStruct;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: CreateRecordCallback,
) => grpc.ClientUnaryCall;

type ListRecordsMethod = (
  request: {
    organizationId: string;
    entityDefinitionId: string;
    filters: { field: string; op: string; value?: ProtoValue }[];
    sort: { field: string; direction: string }[];
    limit: number;
    offset: number;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListRecordsCallback,
) => grpc.ClientUnaryCall;

type ListFilterableFieldsMethod = (
  request: {
    organizationId: string;
    entityDefinitionId: string;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListFilterableFieldsCallback,
) => grpc.ClientUnaryCall;

type GetRecordMethod = (
  request: { organizationId: string; recordId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: CreateRecordCallback,
) => grpc.ClientUnaryCall;

type UpdateRecordMethod = (
  request: {
    organizationId: string;
    recordId: string;
    data: ProtoStruct;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: CreateRecordCallback,
) => grpc.ClientUnaryCall;

type DeleteRecordMethod = (
  request: { organizationId: string; recordId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (error: grpc.ServiceError | null, response?: unknown) => void,
) => grpc.ClientUnaryCall;

interface RecordServiceClient extends grpc.Client {
  createRecord: CreateRecordMethod;
  getRecord: GetRecordMethod;
  updateRecord: UpdateRecordMethod;
  deleteRecord: DeleteRecordMethod;
  listRecords: ListRecordsMethod;
  listFilterableFields: ListFilterableFieldsMethod;
}

type RecordServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => RecordServiceClient;

const PROTO_ROOT = path.join(process.cwd(), "proto");
const PROTO_PATH = path.join(PROTO_ROOT, "record", "v1", "record.proto");
const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: RecordServiceConstructor | undefined;
let client: RecordServiceClient | undefined;

export class RecordError extends Error {
  readonly grpcCode: grpc.status;
  /** Raw detail from the gRPC status, suitable for showing to the user. */
  readonly detail?: string;

  constructor(grpcCode: grpc.status, detail?: string) {
    super(
      detail
        ? `record request failed with gRPC code ${grpcCode}: ${detail}`
        : `record request failed with gRPC code ${grpcCode}`,
    );
    this.name = "RecordError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

function getServiceConstructor(): RecordServiceConstructor {
  if (serviceConstructor) {
    return serviceConstructor;
  }

  const packageDefinition = protoLoader.loadSync(PROTO_PATH, {
    keepCase: false,
    longs: String,
    enums: String,
    defaults: true,
    oneofs: true,
    includeDirs: [PROTO_ROOT],
  });
  const loaded = grpc.loadPackageDefinition(packageDefinition) as unknown as {
    record?: {
      v1?: {
        RecordService?: RecordServiceConstructor;
      };
    };
  };
  const constructor = loaded.record?.v1?.RecordService;
  if (!constructor) {
    throw new Error("RecordService was not found in the record proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): RecordServiceClient {
  if (client) {
    return client;
  }

  const address = (process.env.RECORD_ADDR?.trim() || "127.0.0.1:50055").replace(/^localhost:/, "127.0.0.1:");
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

function callerMetadata(userId: string): grpc.Metadata {
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  return metadata;
}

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
      // Fall back to inspecting the oneof members for loaders that omit `kind`.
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

export function fromProtoStruct(data: ProtoStruct | undefined): RecordData {
  const result: RecordData = {};
  for (const [key, value] of Object.entries(data?.fields ?? {})) {
    result[key] = fromProtoValue(value);
  }
  return result;
}

function mapRecord(raw: RawRecord): CrmRecord {
  return {
    id: raw.id ?? "",
    organization_id: raw.organizationId ?? "",
    entity_definition_id: raw.entityDefinitionId ?? "",
    data: fromProtoStruct(raw.data),
    owner_id: raw.ownerId ?? "",
    creator_id: raw.creatorId ?? "",
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

/**
 * Create a record for an entity (requires record.create). The record
 * service validates `data` against the entity's current field definitions.
 */
export async function createRecord(
  userId: string,
  organizationId: string,
  input: { entityDefinitionId: string; data: RecordData },
): Promise<CrmRecord> {
  const recordClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    recordClient.createRecord(
      {
        organizationId,
        entityDefinitionId: input.entityDefinitionId,
        data: toProtoStruct(input.data),
      },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new RecordError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response?.record;
        if (!raw) {
          reject(new RecordError(grpc.status.INTERNAL, "record was not returned"));
          return;
        }
        resolve(mapRecord(raw));
      },
    );
  });
}

/**
 * Fetch a single record by id (requires record.read). Sensitive values are
 * included as stored: this path exists so owners can edit their records, and
 * callers decide where they may be shown.
 */
export async function getRecord(
  userId: string,
  organizationId: string,
  recordId: string,
): Promise<CrmRecord> {
  const recordClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    recordClient.getRecord(
      { organizationId, recordId },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new RecordError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response?.record;
        if (!raw) {
          reject(new RecordError(grpc.status.NOT_FOUND, "record was not returned"));
          return;
        }
        resolve(mapRecord(raw));
      },
    );
  });
}

/**
 * Replace a record's field values (requires record.update). `data` is the
 * complete desired state — fields missing from it are cleared. The service
 * validates values against the entity's current field definitions and keeps
 * the existing record owner.
 */
export async function updateRecord(
  userId: string,
  organizationId: string,
  recordId: string,
  data: RecordData,
): Promise<CrmRecord> {
  const recordClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    recordClient.updateRecord(
      {
        organizationId,
        recordId,
        data: toProtoStruct(data),
      },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new RecordError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response?.record;
        if (!raw) {
          reject(new RecordError(grpc.status.INTERNAL, "record was not returned"));
          return;
        }
        resolve(mapRecord(raw));
      },
    );
  });
}

/** Delete a record by id (requires record.delete). */
export async function deleteRecord(
  userId: string,
  organizationId: string,
  recordId: string,
): Promise<void> {
  const recordClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    recordClient.deleteRecord(
      { organizationId, recordId },
      callerMetadata(userId),
      { deadline },
      (error) => {
        if (error) {
          reject(new RecordError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve();
      },
    );
  });
}

/**
 * List records for an entity with optional filters, sort, and pagination
 * (requires record.read).
 */
export async function listRecords(
  userId: string,
  organizationId: string,
  input: ListRecordsInput,
): Promise<ListRecordsResult> {
  const recordClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const filters = (input.filters ?? []).map((filter) => ({
    field: filter.field,
    op: filter.op,
    ...(filter.op === "is_null" || filter.op === "is_not_null" || filter.value === undefined
      ? {}
      : { value: toProtoValue(filter.value) }),
  }));
  const sort = (input.sort ?? []).map((clause) => ({
    field: clause.field,
    direction: clause.direction,
  }));

  return new Promise((resolve, reject) => {
    recordClient.listRecords(
      {
        organizationId,
        entityDefinitionId: input.entityDefinitionId,
        filters,
        sort,
        limit: input.limit ?? 50,
        offset: input.offset ?? 0,
      },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new RecordError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve({
          records: (response?.records ?? []).map(mapRecord),
          total_count: Number(response?.totalCount ?? 0),
        });
      },
    );
  });
}

/** List the fields and operators the backend allows for filtering. */
export async function listFilterableFields(
  userId: string,
  organizationId: string,
  entityDefinitionId: string,
): Promise<FilterableField[]> {
  const recordClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    recordClient.listFilterableFields(
      { organizationId, entityDefinitionId },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new RecordError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve(
          (response?.fields ?? []).map((field) => ({
            name: field.name ?? "",
            display_name: field.displayName ?? field.name ?? "",
            field_type: field.fieldType ?? "",
            operators: field.operators ?? [],
            enum_options: field.enumOptions ?? [],
            is_sensitive: field.isSensitive ?? false,
          })),
        );
      },
    );
  });
}
