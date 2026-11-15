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

interface IdentityServiceClient extends grpc.Client {
  getOrCreate: GetOrCreateMethod;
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

  const address = process.env.IDENTITY_LINK_ADDR?.trim() || "localhost:50051";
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
