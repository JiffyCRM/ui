import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

/** One audit entry as returned by the log service (snake_case, ISO times). */
export type AuditEntry = {
  organization_id: string;
  actor_id: string;
  event_type: string;
  entity_ids: string[];
  record_ids: string[];
  field_ids: string[];
  role_ids: string[];
  target_user_ids: string[];
  is_agentic: boolean;
  created_at: string;
};

/** One filter forwarded to the log service (created_at bounds included). */
export type LogFilter = {
  field: string;
  op: string;
  value?: unknown;
};

export type ListLogsInput = {
  filters?: LogFilter[];
  sortDirection?: "asc" | "desc";
  limit?: number;
  offset?: number;
};

export type ListLogsResult = {
  entries: AuditEntry[];
  total_count: number;
};

// proto-loader is configured with keepCase: false, so wire responses arrive
// camelCase with Timestamp objects ({ seconds, nanos }). AuditEntry above
// uses snake_case with ISO string timestamps, so raw responses are
// normalized at this boundary (same pattern as lib/membership.ts).
type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

interface RawLogEntry {
  organizationId?: string;
  actorId?: string;
  eventType?: string;
  entityIds?: string[];
  recordIds?: string[];
  fieldIds?: string[];
  roleIds?: string[];
  targetUserIds?: string[];
  isAgentic?: boolean;
  createdAt?: RawTimestamp;
}

type ListLogsCallback = (
  error: grpc.ServiceError | null,
  response?: { entries?: RawLogEntry[]; totalCount?: number },
) => void;

type ListLogsMethod = (
  request: {
    organizationId: string;
    filters: { field: string; op: string; value?: unknown }[];
    sortDirection: string;
    limit: number;
    offset: number;
  },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListLogsCallback,
) => grpc.ClientUnaryCall;

interface LogServiceClient extends grpc.Client {
  listLogs: ListLogsMethod;
}

type LogServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => LogServiceClient;

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "log",
  "v1",
  "log.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: LogServiceConstructor | undefined;
let client: LogServiceClient | undefined;

export class LogError extends Error {
  readonly grpcCode: grpc.status;

  constructor(grpcCode: grpc.status, detail?: string) {
    super(
      detail
        ? `log request failed with gRPC code ${grpcCode}: ${detail}`
        : `log request failed with gRPC code ${grpcCode}`,
    );
    this.name = "LogError";
    this.grpcCode = grpcCode;
  }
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

function mapLogEntry(raw: RawLogEntry): AuditEntry {
  return {
    organization_id: raw.organizationId ?? "",
    actor_id: raw.actorId ?? "",
    event_type: raw.eventType ?? "",
    entity_ids: raw.entityIds ?? [],
    record_ids: raw.recordIds ?? [],
    field_ids: raw.fieldIds ?? [],
    role_ids: raw.roleIds ?? [],
    target_user_ids: raw.targetUserIds ?? [],
    is_agentic: raw.isAgentic ?? false,
    created_at: timestampToIso(raw.createdAt),
  };
}

function getServiceConstructor(): LogServiceConstructor {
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
    log?: {
      v1?: {
        Log?: LogServiceConstructor;
      };
    };
  };
  const constructor = loaded.log?.v1?.Log;
  if (!constructor) {
    throw new Error("Log was not found in the log proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): LogServiceClient {
  if (client) {
    return client;
  }

  const address = process.env.LOG_ADDR?.trim() || "localhost:50056";
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

/** List audit entries for an organization (requires log.read). */
export async function listLogs(
  userId: string,
  organizationId: string,
  input: ListLogsInput,
): Promise<ListLogsResult> {
  const logClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    logClient.listLogs(
      {
        organizationId,
        filters: input.filters ?? [],
        sortDirection: input.sortDirection ?? "desc",
        limit: input.limit ?? 50,
        offset: input.offset ?? 0,
      },
      metadata,
      { deadline },
      (error, response) => {
        if (error) {
          reject(new LogError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as
          | { entries?: RawLogEntry[]; totalCount?: number }
          | undefined;
        if (!raw) {
          reject(new LogError(grpc.status.INTERNAL));
          return;
        }

        resolve({
          entries: (raw.entries ?? []).map(mapLogEntry),
          total_count: Number(raw.totalCount ?? 0),
        });
      },
    );
  });
}
