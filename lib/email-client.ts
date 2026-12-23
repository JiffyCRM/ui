import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

import { createEmailSigner } from "./email-signer";
import { getCurrentUser } from "./auth/session";

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "email",
  "v1",
  "email.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

const OUTCOME_TYPE_UNSPECIFIED = 0;
const OUTCOME_TYPE_SUCCESS = 1;
const OUTCOME_TYPE_ACCESS_DENIED = 2;
const OUTCOME_TYPE_ERROR = 3;

type GrpcUnaryCallback = (
  error: grpc.ServiceError | null,
  response: unknown,
) => void;

interface EmailServiceClient extends grpc.Client {
  createAuthRequest: (
    request: unknown,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: GrpcUnaryCallback,
  ) => grpc.ClientUnaryCall;

  completeAuth: (
    request: unknown,
    metadata: grpc.Metadata,
    options: grpc.CallOptions,
    callback: GrpcUnaryCallback,
  ) => grpc.ClientUnaryCall;
}

let serviceConstructor: new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => EmailServiceClient | undefined;
let client: EmailServiceClient | undefined;

function getServiceConstructor() {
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
    email?: {
      v1?: {
        EmailService: new (
          address: string,
          credentials: grpc.ChannelCredentials,
        ) => EmailServiceClient;
      };
    };
  };

  const constructor = loaded.email?.v1?.EmailService;
  if (!constructor) {
    throw new Error("EmailService was not found in the email proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): EmailServiceClient {
  if (client) {
    return client;
  }

  const ServiceConstructor = getServiceConstructor();
  const address = (process.env.EMAIL_ADDR?.trim() || "127.0.0.1:50056").replace(/^localhost:/, "127.0.0.1:");
  client = new ServiceConstructor(
    address,
    grpc.credentials.createInsecure(),
  );
  return client!;
}

function timestampToDate(ts: {
  seconds: string;
  nanos: number;
} | null | undefined): Date {
  if (!ts) {
    return new Date();
  }
  return new Date(Number(ts.seconds) * 1000 + Math.round(ts.nanos / 1_000_000));
}

export interface CreateAuthRequestResult {
  authUrl: string;
  stateHash: Uint8Array;
  flowId: string;
  expiresAt: Date;
}

export interface CompleteAuthResult {
  mailboxId?: string;
  provider: string;
  providerAccountId?: string;
  emailAddressHash?: Uint8Array;
  connectedAt: Date;
}

export async function createAuthRequest(
  organizationId: string,
  nonceHash: Uint8Array,
): Promise<CreateAuthRequestResult> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthenticated: no current user");
  }

  const signer = createEmailSigner();
  const assertion = signer.sign(user.id);

  const clientInstance = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.set("x-user-id", user.id);
  metadata.set("x-ui-assertion", assertion);

  return new Promise((resolve, reject) => {
    clientInstance.createAuthRequest(
      { organization_id: organizationId, nonce_hash: nonceHash },
      metadata,
      { deadline },
      (error: grpc.ServiceError | null, response: unknown) => {
        if (error) {
          reject(error);
          return;
        }
        const res = response as {
          auth_url?: string;
          state_hash?: Uint8Array;
          flow_id?: string;
          expires_at?: { seconds: string; nanos: number };
        };
        resolve({
          authUrl: res.auth_url ?? "",
          stateHash: res.state_hash ?? new Uint8Array(0),
          flowId: res.flow_id ?? "",
          expiresAt: timestampToDate(res.expires_at),
        });
      },
    );
  });
}

export async function completeAuth(
  state: Uint8Array,
  nonceHash: Uint8Array,
  code: string | undefined,
  outcomeType: number,
): Promise<CompleteAuthResult> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("Unauthenticated: no current user");
  }

  const signer = createEmailSigner();
  const assertion = signer.sign(user.id);

  const clientInstance = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.set("x-user-id", user.id);
  metadata.set("x-ui-assertion", assertion);

  const request: Record<string, unknown> = {
    state,
    nonce_hash: nonceHash,
    outcome_type: outcomeType,
  };
  if (code !== undefined && code !== null && code !== "") {
    request.code = code;
  }

  return new Promise((resolve, reject) => {
    clientInstance.completeAuth(
      request,
      metadata,
      { deadline },
      (error: grpc.ServiceError | null, response: unknown) => {
        if (error) {
          reject(error);
          return;
        }
        const res = response as {
          mailbox_id?: string;
          provider?: string;
          provider_account_id?: string;
          email_address_hash?: Uint8Array;
          connected_at?: { seconds: string; nanos: number };
        };
        resolve({
          mailboxId: res.mailbox_id || undefined,
          provider: res.provider ?? "gmail",
          providerAccountId: res.provider_account_id || undefined,
          emailAddressHash: res.email_address_hash || undefined,
          connectedAt: timestampToDate(res.connected_at),
        });
      },
    );
  });
}

export {
  OUTCOME_TYPE_UNSPECIFIED,
  OUTCOME_TYPE_SUCCESS,
  OUTCOME_TYPE_ACCESS_DENIED,
  OUTCOME_TYPE_ERROR,
};
