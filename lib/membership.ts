import "server-only";

import path from "node:path";
import * as grpc from "@grpc/grpc-js";
import * as protoLoader from "@grpc/proto-loader";

export type Organization = {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type CreateOrganizationRequest = {
  name: string;
  slug?: string;
};

export type ListOrganizationsResponse = {
  organizations: Organization[];
};

export type Invitation = {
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

export type CreateInvitationRequest = {
  organization_id: string;
  email: string;
  role_ids: string[];
  expires_in_hours: number;
};

export type CreateInvitationResponse = {
  invitation: Invitation;
  token: string;
};

export type AcceptInvitationRequest = {
  token: string;
  email: string;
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

type ListMyOrganizationsCallback = (
  error: grpc.ServiceError | null,
  response?: ListOrganizationsResponse,
) => void;

type CreateOrganizationCallback = (
  error: grpc.ServiceError | null,
  response?: Organization,
) => void;

type CreateInvitationCallback = (
  error: grpc.ServiceError | null,
  response?: CreateInvitationResponse,
) => void;

type AcceptInvitationCallback = (
  error: grpc.ServiceError | null,
  response?: Member,
) => void;

type ListInvitationsCallback = (
  error: grpc.ServiceError | null,
  response?: { invitations: Invitation[] },
) => void;

type ListMyOrganizationsMethod = (
  request: Record<string, never>,
  options: grpc.CallOptions,
  callback: ListMyOrganizationsCallback,
) => grpc.ClientUnaryCall;

type CreateOrganizationMethod = (
  request: CreateOrganizationRequest,
  options: grpc.CallOptions,
  callback: CreateOrganizationCallback,
) => grpc.ClientUnaryCall;

type CreateInvitationMethod = (
  request: CreateInvitationRequest,
  options: grpc.CallOptions,
  callback: CreateInvitationCallback,
) => grpc.ClientUnaryCall;

type AcceptInvitationMethod = (
  request: AcceptInvitationRequest,
  options: grpc.CallOptions,
  callback: AcceptInvitationCallback,
) => grpc.ClientUnaryCall;

type ListInvitationsMethod = (
  request: { organization_id: string; status_filter: string },
  options: grpc.CallOptions,
  callback: ListInvitationsCallback,
) => grpc.ClientUnaryCall;

interface MembershipServiceClient extends grpc.Client {
  listMyOrganizations: ListMyOrganizationsMethod;
  createOrganization: CreateOrganizationMethod;
  createInvitation: CreateInvitationMethod;
  acceptInvitation: AcceptInvitationMethod;
  listInvitations: ListInvitationsMethod;
}

type MembershipServiceConstructor = new (
  address: string,
  credentials: grpc.ChannelCredentials,
) => MembershipServiceClient;

const PROTO_PATH = path.join(
  process.cwd(),
  "proto",
  "membership",
  "v1",
  "membership.proto",
);

const REQUEST_TIMEOUT_MS = 5_000;

let serviceConstructor: MembershipServiceConstructor | undefined;
let client: MembershipServiceClient | undefined;

export class MembershipError extends Error {
  readonly grpcCode: grpc.status;

  constructor(grpcCode: grpc.status) {
    super(`membership request failed with gRPC code ${grpcCode}`);
    this.name = "MembershipError";
    this.grpcCode = grpcCode;
  }
}

function getServiceConstructor(): MembershipServiceConstructor {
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
    membership?: {
      v1?: {
        MembershipService?: MembershipServiceConstructor;
      };
    };
  };
  const constructor = loaded.membership?.v1?.MembershipService;
  if (!constructor) {
    throw new Error("MembershipService was not found in the membership proto");
  }

  serviceConstructor = constructor;
  return constructor;
}

function getClient(): MembershipServiceClient {
  if (client) {
    return client;
  }

  const address = process.env.USER_SERVICE_ADDR?.trim() || "localhost:50053";
  const ServiceConstructor = getServiceConstructor();
  client = new ServiceConstructor(address, grpc.credentials.createInsecure());
  return client;
}

export async function listMyOrganizations(
  userId: string,
): Promise<ListOrganizationsResponse> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.listMyOrganizations({}, { deadline, metadata } as any, (error: grpc.ServiceError | null, response?: ListOrganizationsResponse) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN));
        return;
      }
      if (!response) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(response);
    });
  });
}

export async function createOrganization(
  userId: string,
  input: CreateOrganizationRequest,
): Promise<Organization> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.createOrganization(input, { deadline, metadata } as any, (error: grpc.ServiceError | null, response?: Organization) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN));
        return;
      }
      if (!response?.organization_id) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(response);
    });
  });
}

export async function createInvitation(
  userId: string,
  input: CreateInvitationRequest,
): Promise<CreateInvitationResponse> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.createInvitation(input, { deadline, metadata } as any, (error: grpc.ServiceError | null, response?: CreateInvitationResponse) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN));
        return;
      }
      if (!response?.invitation?.invitation_id) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(response);
    });
  });
}

export async function acceptInvitation(
  userId: string,
  input: AcceptInvitationRequest,
): Promise<Member> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.acceptInvitation(input, { deadline, metadata } as any, (error: grpc.ServiceError | null, response?: Member) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN));
        return;
      }
      if (!response?.internal_id) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(response);
    });
  });
}

export async function listInvitations(
  userId: string,
  organizationId: string,
): Promise<Invitation[]> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.listInvitations({ organization_id: organizationId, status_filter: "" }, { deadline, metadata } as any, (error: grpc.ServiceError | null, response?: { invitations: Invitation[] }) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN));
        return;
      }
      if (!response) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(response.invitations ?? []);
    });
  });
}