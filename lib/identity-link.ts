import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

type GetOrCreateRequest = {
  provider: string;
  providerSubject: string;
  email: string;
};

type UserMessage = {
  id?: string;
};

type GetOrCreateCallback = (
  error: grpc.ServiceError | null,
  response?: UserMessage,
) => void;

type GetOrCreateMethod = (
  request: GetOrCreateRequest,
  options: grpc.CallOptions,
  callback: GetOrCreateCallback,
) => grpc.ClientUnaryCall;

export type ProviderAccount = {
  id: string;
  provider: string;
  created_at: string;
};

type ListProvidersCallback = (
  error: grpc.ServiceError | null,
  response?: { providers?: unknown[] },
) => void;

type ListProvidersMethod = (
  request: { userId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListProvidersCallback,
) => grpc.ClientUnaryCall;

interface IdentityServiceClient extends grpc.Client {
  getOrCreate: GetOrCreateMethod;
  listProviders: ListProvidersMethod;
}

type IdentityServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => IdentityServiceClient;

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "identity",
  "v1",
  "identity.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: IdentityServiceConstructor | undefined;
let client: IdentityServiceClient | undefined;

export class IdentityLinkError extends Error {
  readonly grpcCode: grpc.status;

  constructor(grpcCode: grpc.status) {
    super(`identity-link request failed with gRPC code ${grpcCode}`);
    this.name = "IdentityLinkError";
    this.grpcCode = grpcCode;
  }
}

function getServiceConstructor(): IdentityServiceConstructor {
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
    identity?: {
      v1?: {
        IdentityService?: IdentityServiceConstructor;
      };
    };
  };
  const constructor = loaded.identity?.v1?.IdentityService;
  if (!constructor) {
    throw new Error("IdentityService was not found in the identity-link proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): IdentityServiceClient {
  if (client) {
    return client;
  }

  const address = (process.env.IDENTITY_LINK_ADDR?.trim() || "127.0.0.1:50051").replace(/^localhost:/, "127.0.0.1:");
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

export async function getOrCreateUser(input: GetOrCreateRequest): Promise<{ id: string }> {
  const identityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);

  return new Promise((resolve, reject) => {
    identityClient.getOrCreate(input, { deadline }, (error, response) => {
      if (error) {
        reject(new IdentityLinkError(error.code ?? grpc.status.UNKNOWN));
        return;
      }
      if (!response?.id) {
        reject(new IdentityLinkError(grpc.status.INTERNAL));
        return;
      }

      resolve({ id: response.id });
    });
  });
}

type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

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

/**
 * List the OAuth provider accounts linked to a user. Requires x-user-id
 * metadata (identity-link authenticates every RPC except the sign-in entry
 * points). The provider subject is deliberately NOT exposed: callers get
 * only the provider name and link date.
 */
export async function listProviders(userId: string): Promise<ProviderAccount[]> {
  const rawProviders = await listProvidersRaw(userId);
  return rawProviders.map((raw) => ({
    id: raw.id ?? "",
    provider: raw.provider ?? "",
    created_at: timestampToIso(raw.createdAt),
  }));
}

type RawProviderAccount = {
  id?: string;
  provider?: string;
  providerSubject?: string;
  createdAt?: RawTimestamp;
};

async function listProvidersRaw(userId: string): Promise<RawProviderAccount[]> {
  const identityClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    identityClient.listProviders(
      { userId },
      metadata,
      { deadline },
      (error, response) => {
        if (error) {
          reject(new IdentityLinkError(error.code ?? grpc.status.UNKNOWN));
          return;
        }
        resolve((response?.providers ?? []) as RawProviderAccount[]);
      },
    );
  });
}

