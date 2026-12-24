import "server-only";

import {
  callOrchestra,
  acceptInvitationViaOrchestra,
  assignRolesViaOrchestra,
  createInvitationViaOrchestra,
  createOrganizationWithDefaultsViaOrchestra,
  createRoleViaOrchestra,
  deleteRoleViaOrchestra,
  getOrganizationMembersViaOrchestra,
  getOrganizationPermissionsViaOrchestra,
  getOrganizationRolesViaOrchestra,
  listMyOrganizationsViaOrchestra,
  removeMemberViaOrchestra,
  removeRolesViaOrchestra,
  reorderRolesViaOrchestra,
  updateRoleViaOrchestra,
} from "./orchestra";
import { resolveOrchestraAddr } from "./orchestra-addr";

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

export type Permission = {
  permission_id: string;
  code: string;
  description: string;
};

export type CreateRoleRequest = {
  name: string;
  permissions: string[];
};

export type UpdateRoleRequest = {
  name?: string;
  permissions?: string[];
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

export class MembershipError extends Error {
  readonly grpcCode: number;
  readonly detail?: string;

  constructor(grpcCode: number, detail?: string) {
    super(
      detail
        ? `membership request failed with gRPC code ${grpcCode}: ${detail}`
        : `membership request failed with gRPC code ${grpcCode}`,
    );
    this.name = "MembershipError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

function mapMembershipError(grpcCode: number, detail?: string): MembershipError {
  return new MembershipError(grpcCode, detail);
}

function mapMemberFromOrgResult(result: {
  organization_id: string;
  internal_id: string;
  roles: Role[];
}): Member {
  return {
    organization_id: result.organization_id,
    internal_id: result.internal_id,
    status: "active",
    joined_at: "",
    roles: result.roles,
    highest_position: 0,
    created_at: "",
    updated_at: "",
  };
}

// ---------------------------------------------------------------------------
// Orchestra-first public API (ORCHESTRA_ADDR is required)
// ---------------------------------------------------------------------------

/**
 * List organizations where the caller is an active member through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function listMyOrganizations(
  userId: string,
): Promise<ListOrganizationsResponse> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => listMyOrganizationsViaOrchestra(addr, userId).then((r) => ({ organizations: r })),
    mapMembershipError,
  );
}

/**
 * Create an organization through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function createOrganization(
  userId: string,
  input: CreateOrganizationRequest,
): Promise<Organization> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      createOrganizationWithDefaultsViaOrchestra(addr, userId, {
        name: input.name,
        slug: input.slug ?? "",
      }),
    mapMembershipError,
  );
}

/**
 * Create an invitation through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function createInvitation(
  userId: string,
  input: CreateInvitationRequest,
): Promise<CreateInvitationResponse> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      createInvitationViaOrchestra(addr, userId, input.organization_id, {
        email: input.email,
        roleIds: input.role_ids,
        expiresInHours: input.expires_in_hours,
      }),
    mapMembershipError,
  );
}

/**
 * Accept an invitation through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function acceptInvitation(
  userId: string,
  input: AcceptInvitationRequest,
): Promise<Member> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      acceptInvitationViaOrchestra(addr, userId, {
        token: input.token,
        email: input.email,
      }).then((r) => mapMemberFromOrgResult(r)),
    mapMembershipError,
  );
}

/**
 * List all members of an organization through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function listMembers(
  userId: string,
  organizationId: string,
): Promise<Member[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      getOrganizationMembersViaOrchestra(addr, userId, organizationId).then((data) =>
        data.members.map((m) => ({
          organization_id: m.organization_id,
          internal_id: m.internal_id,
          status: m.status,
          joined_at: m.joined_at,
          roles: m.roles,
          highest_position: m.highest_position,
          created_at: m.created_at,
          updated_at: m.updated_at,
          name: m.name ?? null,
          avatar_url: m.avatar_url ?? null,
        })),
      ),
    mapMembershipError,
  );
}

/**
 * Whether the caller holds a permission in an organization through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function checkPermission(
  userId: string,
  organizationId: string,
  permission: string,
): Promise<boolean> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      getOrganizationPermissionsViaOrchestra(addr, userId, organizationId).then(
        (data) => (data.effectivePermissions ?? []).includes(permission),
      ),
    mapMembershipError,
  );
}

/**
 * List roles through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function listRoles(userId: string, organizationId: string): Promise<Role[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      getOrganizationRolesViaOrchestra(addr, userId, organizationId).then((d) => d.roles),
    mapMembershipError,
  );
}

/**
 * List the full permission catalogue through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function listPermissions(
  userId: string,
  organizationId: string,
): Promise<Permission[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      getOrganizationPermissionsViaOrchestra(addr, userId, organizationId).then(
        (d) => d.permissions,
      ),
    mapMembershipError,
  );
}

/**
 * Effective permission codes held by the caller through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function getEffectivePermissions(
  userId: string,
  organizationId: string,
): Promise<string[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      getOrganizationPermissionsViaOrchestra(addr, userId, organizationId).then(
        (d) => d.effectivePermissions ?? [],
      ),
    mapMembershipError,
  );
}

/**
 * Create a role through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function createRole(
  userId: string,
  organizationId: string,
  input: CreateRoleRequest,
): Promise<Role> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      createRoleViaOrchestra(addr, userId, organizationId, {
        name: input.name,
        permissions: input.permissions,
      }),
    mapMembershipError,
  );
}

/**
 * Update a role through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function updateRole(
  userId: string,
  organizationId: string,
  roleId: string,
  input: UpdateRoleRequest,
): Promise<Role> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      updateRoleViaOrchestra(addr, userId, organizationId, roleId, {
        name: input.name,
        permissions: input.permissions,
      }),
    mapMembershipError,
  );
}

/**
 * Delete a role through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function deleteRole(
  userId: string,
  organizationId: string,
  roleId: string,
): Promise<void> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => deleteRoleViaOrchestra(addr, userId, organizationId, roleId),
    mapMembershipError,
  );
}

/**
 * Persist a new role hierarchy order through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function reorderRoles(
  userId: string,
  organizationId: string,
  roleIds: string[],
): Promise<Role[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => reorderRolesViaOrchestra(addr, userId, organizationId, roleIds),
    mapMembershipError,
  );
}

/**
 * Assign roles to a member through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function assignRoles(
  userId: string,
  organizationId: string,
  targetId: string,
  roleIds: string[],
): Promise<Member> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      assignRolesViaOrchestra(addr, userId, organizationId, targetId, roleIds).then((r) =>
        mapMemberFromOrgResult(r),
      ),
    mapMembershipError,
  );
}

/**
 * Remove roles from a member through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function removeRoles(
  userId: string,
  organizationId: string,
  targetId: string,
  roleIds: string[],
): Promise<Member> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) =>
      removeRolesViaOrchestra(addr, userId, organizationId, targetId, roleIds).then((r) =>
        mapMemberFromOrgResult(r),
      ),
    mapMembershipError,
  );
}

/**
 * Kick a member from an organization through Orchestra. Requires ORCHESTRA_ADDR to be set.
 */
export async function removeMember(
  userId: string,
  organizationId: string,
  targetId: string,
): Promise<void> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => removeMemberViaOrchestra(addr, userId, organizationId, targetId),
    mapMembershipError,
  );
}
