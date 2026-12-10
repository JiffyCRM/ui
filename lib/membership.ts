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
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListMyOrganizationsCallback,
) => grpc.ClientUnaryCall;

type CreateOrganizationMethod = (
  request: CreateOrganizationRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: CreateOrganizationCallback,
) => grpc.ClientUnaryCall;

type CreateInvitationMethod = (
  request: CreateInvitationRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: CreateInvitationCallback,
) => grpc.ClientUnaryCall;

type AcceptInvitationMethod = (
  request: AcceptInvitationRequest,
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: AcceptInvitationCallback,
) => grpc.ClientUnaryCall;

type ListInvitationsMethod = (
  // Wire keys are camelCase: proto-loader runs with keepCase: false.
  request: { organizationId: string; statusFilter: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListInvitationsCallback,
) => grpc.ClientUnaryCall;

type ListMembersCallback = (
  error: grpc.ServiceError | null,
  response?: { members?: Member[] },
) => void;

type ListMembersMethod = (
  request: { organizationId: string; statusFilter: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: ListMembersCallback,
) => grpc.ClientUnaryCall;

type CheckPermissionMethod = (
  request: { organizationId: string; permission: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (
    error: grpc.ServiceError | null,
    response?: { allowed?: boolean },
  ) => void,
) => grpc.ClientUnaryCall;

type ListRolesMethod = (
  request: { organizationId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (
    error: grpc.ServiceError | null,
    response?: { roles?: Role[] },
  ) => void,
) => grpc.ClientUnaryCall;

type RoleAssignmentMethod = (
  request: { organizationId: string; internalId: string; roleIds: string[] },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (
    error: grpc.ServiceError | null,
    response?: Member,
  ) => void,
) => grpc.ClientUnaryCall;

type RemoveMemberMethod = (
  request: { organizationId: string; internalId: string },
  metadata: grpc.Metadata,
  options: grpc.CallOptions,
  callback: (error: grpc.ServiceError | null) => void,
) => grpc.ClientUnaryCall;

interface MembershipServiceClient extends grpc.Client {
  listMyOrganizations: ListMyOrganizationsMethod;
  createOrganization: CreateOrganizationMethod;
  createInvitation: CreateInvitationMethod;
  acceptInvitation: AcceptInvitationMethod;
  listInvitations: ListInvitationsMethod;
  listMembers: ListMembersMethod;
  checkPermission: CheckPermissionMethod;
  listRoles: ListRolesMethod;
  assignRoles: RoleAssignmentMethod;
  removeRoles: RoleAssignmentMethod;
  removeMember: RemoveMemberMethod;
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

  constructor(grpcCode: grpc.status, detail?: string) {
    super(
      detail
        ? `membership request failed with gRPC code ${grpcCode}: ${detail}`
        : `membership request failed with gRPC code ${grpcCode}`,
    );
    this.name = "MembershipError";
    this.grpcCode = grpcCode;
  }
}

// proto-loader is configured with keepCase: false, so wire responses arrive
// camelCase with Timestamp objects ({ seconds, nanos }). The exported types
// above (and every API route/client) use snake_case with ISO string
// timestamps, so raw responses are normalized at this boundary.
type RawTimestamp = { seconds?: string | number; nanos?: number } | undefined;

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

interface RawOrganization {
  organizationId?: string;
  name?: string;
  slug?: string;
  status?: string;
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

function mapMember(raw: RawMember): Member {
  return {
    organization_id: raw.organizationId ?? "",
    internal_id: raw.internalId ?? "",
    status: raw.status ?? "",
    joined_at: timestampToIso(raw.joinedAt),
    roles: (raw.roles ?? []).map(mapRole),
    highest_position: raw.highestPosition ?? 0,
    created_at: timestampToIso(raw.createdAt),
    updated_at: timestampToIso(raw.updatedAt),
  };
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

  const address = process.env.MEMBERSHIP_ADDR?.trim() || "localhost:50052";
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
    membershipClient.listMyOrganizations({}, metadata, { deadline }, (error: grpc.ServiceError | null, response?: ListOrganizationsResponse) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
        return;
      }
      const raw = response as unknown as
        | { organizations?: RawOrganization[] }
        | undefined;
      if (!raw) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve({ organizations: (raw.organizations ?? []).map(mapOrganization) });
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
    membershipClient.createOrganization(input, metadata, { deadline }, (error: grpc.ServiceError | null, response?: Organization) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
        return;
      }
      const raw = response as unknown as RawOrganization | undefined;
      if (!raw?.organizationId) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(mapOrganization(raw));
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
    membershipClient.createInvitation(input, metadata, { deadline }, (error: grpc.ServiceError | null, response?: CreateInvitationResponse) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
        return;
      }
      const raw = response as unknown as
        | { invitation?: RawInvitation; token?: string }
        | undefined;
      if (!raw?.invitation?.invitationId) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve({
        invitation: mapInvitation(raw.invitation),
        token: raw.token ?? "",
      });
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
    membershipClient.acceptInvitation(input, metadata, { deadline }, (error: grpc.ServiceError | null, response?: Member) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
        return;
      }
      const raw = response as unknown as RawMember | undefined;
      if (!raw?.internalId) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve(mapMember(raw));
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
    membershipClient.listInvitations({ organizationId, statusFilter: "" }, metadata, { deadline }, (error: grpc.ServiceError | null, response?: { invitations: Invitation[] }) => {
      if (error) {
        reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
        return;
      }
      const raw = response as unknown as
        | { invitations?: RawInvitation[] }
        | undefined;
      if (!raw) {
        reject(new MembershipError(grpc.status.INTERNAL));
        return;
      }

      resolve((raw.invitations ?? []).map(mapInvitation));
    });
  });
}

/**
 * List all members of an organization (actor must be an active member
 * with org.members.read permission, enforced by the membership service).
 * Returns the full list; filtering/sorting/pagination happen in the UI.
 */
export async function listMembers(
  userId: string,
  organizationId: string,
): Promise<Member[]> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.listMembers(
      { organizationId, statusFilter: "" },
      metadata,
      { deadline },
      (error, response) => {
        if (error) {
          reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as
          | { members?: RawMember[] }
          | undefined;
        if (!raw) {
          reject(new MembershipError(grpc.status.INTERNAL));
          return;
        }
        resolve((raw.members ?? []).map(mapMember));
      },
    );
  });
}

/**
 * Whether the caller holds a permission in an organization
 * (e.g. "org.members.manage"). internal_id defaults to the caller.
 */
export async function checkPermission(
  userId: string,
  organizationId: string,
  permission: string,
): Promise<boolean> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.checkPermission(
      { organizationId, permission },
      metadata,
      { deadline },
      (error, response) => {
        if (error) {
          reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve(Boolean(response?.allowed));
      },
    );
  });
}

export async function listRoles(userId: string, organizationId: string): Promise<Role[]> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.listRoles(
      { organizationId },
      metadata,
      { deadline },
      (error, response) => {
        if (error) {
          reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as { roles?: RawRole[] } | undefined;
        if (!raw) {
          reject(new MembershipError(grpc.status.INTERNAL));
          return;
        }
        resolve((raw.roles ?? []).map(mapRole));
      },
    );
  });
}

async function roleAssignment(
  userId: string,
  organizationId: string,
  targetId: string,
  roleIds: string[],
  assign: boolean,
): Promise<Member> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);
  const method = assign ? membershipClient.assignRoles : membershipClient.removeRoles;

  return new Promise((resolve, reject) => {
    // grpc-js methods must be invoked on the client (unbound calls lose `this`).
    method.call(
      membershipClient,
      { organizationId, internalId: targetId, roleIds },
      metadata,
      { deadline },
      (error, response) => {
        if (error) {
          reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        const raw = response as unknown as RawMember | undefined;
        if (!raw?.internalId) {
          reject(new MembershipError(grpc.status.INTERNAL));
          return;
        }
        resolve(mapMember(raw));
      },
    );
  });
}

export async function assignRoles(
  userId: string,
  organizationId: string,
  targetId: string,
  roleIds: string[],
): Promise<Member> {
  return roleAssignment(userId, organizationId, targetId, roleIds, true);
}

export async function removeRoles(
  userId: string,
  organizationId: string,
  targetId: string,
  roleIds: string[],
): Promise<Member> {
  return roleAssignment(userId, organizationId, targetId, roleIds, false);
}

/**
 * Kick a member from an organization. The membership service enforces
 * org.members.manage and role hierarchy (actor must be strictly above
 * the target, which also makes self-kick impossible server-side).
 */
export async function removeMember(
  userId: string,
  organizationId: string,
  targetId: string,
): Promise<void> {
  const membershipClient = getClient();
  const deadline = new Date(Date.now() + REQUEST_TIMEOUT_MS);
  const metadata = new grpc.Metadata();
  metadata.add("x-user-id", userId);

  return new Promise((resolve, reject) => {
    membershipClient.removeMember(
      { organizationId, internalId: targetId },
      metadata,
      { deadline },
      (error) => {
        if (error) {
          reject(new MembershipError(error.code ?? grpc.status.UNKNOWN, error.details));
          return;
        }
        resolve();
      },
    );
  });
}