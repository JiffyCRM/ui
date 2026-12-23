import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

export type UserProfile = {
  internal_id: string;
  name: string;
  avatar_url: string;
  created_at: string;
  updated_at: string;
};

export type UpsertUserRequest = {
  name: string;
  avatar_url?: string;
};

// proto-loader is configured with keepCase: false, so wire responses arrive
// camelCase with Timestamp objects ({ seconds, nanos }). UserProfile above
// uses snake_case with ISO string timestamps, so raw responses are
// normalized at this boundary (same pattern as lib/membership.ts).
type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

interface RawUserProfile {
  internalId?: string;
  name?: string;
  avatarUrl?: string;
  createdAt?: RawTimestamp;
  updatedAt?: RawTimestamp;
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

function mapUserProfile(raw: RawUserProfile): UserProfile {
  return {
    internal_id: raw.internalId ?? "",
    name: raw.name ?? "",
    avatar_url: raw.avatarUrl ?? "",
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
}

type UserCallback = (
  error: grpc.ServiceError | null,
  response?: UserProfile,
) => void;

type GetUserMethod = (
  request: { internalId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: UserCallback,
) => grpc.ClientUnaryCall;

type UpsertUserMethod = (
  request: { internalId: string; name: string; avatarUrl: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: UserCallback,
) => grpc.ClientUnaryCall;

type DeleteUserMethod = (
  request: { internalId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (error: grpc.ServiceError | null) => void,
) => grpc.ClientUnaryCall;

interface UserServiceClient extends grpc.Client {
  getUser: GetUserMethod;
  upsertUser: UpsertUserMethod;
  deleteUser: DeleteUserMethod;
}

type UserServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => UserServiceClient;

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "user",
  "v1",
  "user.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: UserServiceConstructor | undefined;
let client: UserServiceClient | undefined;

export class UserError extends Error {
  readonly grpcCode: grpc.status;

  constructor(grpcCode: grpc.status) {
    super(`user request failed with gRPC code ${grpcCode}`);
    this.name = "UserError";
    this.grpcCode = grpcCode;
  }
}

function getServiceConstructor(): UserServiceConstructor {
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
    user?: {
      v1?: {
        UserService?: UserServiceConstructor;
      };
    };
  };
  const constructor = loaded.user?.v1?.UserService;
  if (!constructor) {
    throw new Error("UserService was not found in the user proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): UserServiceClient {
  if (client) {
    return client;
  }

  const address = (process.env.USER_SERVICE_ADDR?.trim() || "127.0.0.1:50053").replace(/^localhost:/, "127.0.0.1:");
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

function callerMetadata(userId: string): grpc.Metadata {
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  return metadata;
}

/**
 * Fetch a profile by internal id. Rejects with UserError; a missing or
 * soft-deleted profile surfaces as grpc.status.NOT_FOUND (5).
 */
export async function getUserProfile(userId: string): Promise<UserProfile> {
  const userClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    userClient.getUser(
      { internalId: userId },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new UserError(error.code ?? grpc.status.UNKNOWN));
          return;
        }
        const raw = response as unknown as RawUserProfile | undefined;
        if (!raw?.internalId) {
          reject(new UserError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapUserProfile(raw));
      },
    );
  });
}

/**
 * Create or update the caller's own profile. internal_id must match the
 * x-user-id metadata caller (enforced by the user service).
 */
export async function upsertUserProfile(
  userId: string,
  input: UpsertUserRequest,
): Promise<UserProfile> {
  const userClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    userClient.upsertUser(
      { internalId: userId, name: input.name, avatarUrl: input.avatar_url ?? "" },
      callerMetadata(userId),
      { deadline },
      (error, response) => {
        if (error) {
          reject(new UserError(error.code ?? grpc.status.UNKNOWN));
          return;
        }
        const raw = response as unknown as RawUserProfile | undefined;
        if (!raw?.internalId) {
          reject(new UserError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapUserProfile(raw));
      },
    );
  });
}

/**
 * Soft-delete the caller's own profile. The identity-link record and
 * session survive; a later upsert restores the profile.
 */
export async function deleteUserProfile(userId: string): Promise<void> {
  const userClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    userClient.deleteUser(
      { internalId: userId },
      callerMetadata(userId),
      { deadline },
      (error) => {
        if (error) {
          reject(new UserError(error.code ?? grpc.status.UNKNOWN));
          return;
        }
        resolve();
      },
    );
  });
}
