"use client";

import { useState, useEffect } from "react";
import { ChevronLeft, AlertCircle } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useToastManager } from "@/components/ui/toast";
import type { PermissionCatalogueEntry } from "@/lib/permissions";
import { moveRoleTo, type DropPlacement } from "@/lib/role-order";
import { CreateRoleDialog } from "./create-role-dialog";
import { EditRoleDialog } from "./edit-role-dialog";
import { EditMemberRolesDialog } from "./edit-member-roles-dialog";
import { MembersTable } from "./members-table";
import { InvitationsTable } from "./invitations-table";
import { RolesTable } from "./roles-table";
import { EntitiesView } from "./entities-view";
import { OrganizationSettings } from "./organization-settings";
import { InviteDialog } from "./invite-dialog";
import { KickDialog } from "./kick-dialog";
import { DeleteEntityDialog } from "./delete-entity-dialog";
import { RoleOrderSaveBar } from "./role-order-save-bar";
import { DeleteRoleDialog } from "./delete-role-dialog";

interface Organization {
  organization_id: string;
  name: string;
  slug: string;
  status: string;
  created_at: string;
  updated_at: string;
}

export interface Member {
  organization_id: string;
  internal_id: string;
  name: string | null;
  avatar_url: string | null;
  status: string;
  joined_at: string;
  roles: Role[];
  highest_position: number;
  created_at: string;
  updated_at: string;
}

export interface Role {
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
}

interface Invitation {
  invitation_id: string;
  organization_id: string;
  invited_internal_id: string;
  roles: Role[];
  status: string;
  invited_by: string;
  expires_at: string;
  created_at: string;
  accepted_at: string;
}

interface EntityField {
  id: string;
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
}

interface EntityWithFields {
  id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  fields: EntityField[];
}

type Section = "overview" | "members" | "roles" | "invitations" | "entities" | "settings";

export function OrganizationDetailClient({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const { add } = useToastManager();

  const [organization, setOrganization] = useState<Organization | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const searchParams = useSearchParams();
  const sectionParam = searchParams.get("section");
  const entityParam = searchParams.get("entity");
  const activeSection: Section =
    sectionParam === "members" ||
    sectionParam === "roles" ||
    sectionParam === "invitations" ||
    sectionParam === "entities" ||
    sectionParam === "settings"
      ? sectionParam
      : "overview";

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRoleIds, setInviteRoleIds] = useState<string[]>([]);
  const [canManageMembers, setCanManageMembers] = useState(false);
  const [canAssignRoles, setCanAssignRoles] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [kickTarget, setKickTarget] = useState<Member | null>(null);
  const [kicking, setKicking] = useState(false);
  const [editTarget, setEditTarget] = useState<Member | null>(null);
  const [allRoles, setAllRoles] = useState<Role[]>([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState<string[]>([]);
  const [savingRoles, setSavingRoles] = useState(false);
  const [entities, setEntities] = useState<EntityWithFields[]>([]);
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePermissions, setNewRolePermissions] = useState<string[]>([]);
  const [roleNameServerError, setRoleNameServerError] = useState<string | null>(null);
  const [editTargetRole, setEditTargetRole] = useState<Role | null>(null);
  const [editRoleName, setEditRoleName] = useState("");
  const [editRolePermissions, setEditRolePermissions] = useState<string[]>([]);
  const [editRoleNameServerError, setEditRoleNameServerError] = useState<string | null>(null);
  const [savingEditRole, setSavingEditRole] = useState(false);
  const [deleteTargetRole, setDeleteTargetRole] = useState<Role | null>(null);
  const [deletingRole, setDeletingRole] = useState(false);
  const [permissionCatalogue, setPermissionCatalogue] = useState<PermissionCatalogueEntry[] | null>(null);
  const [effectivePermissions, setEffectivePermissions] = useState<string[] | null>(null);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const [creatingRole, setCreatingRole] = useState(false);
  const [draftRoles, setDraftRoles] = useState<Role[] | null>(null);
  const [savingRoleOrder, setSavingRoleOrder] = useState(false);
  const [draggedRoleId, setDraggedRoleId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ roleId: string; placement: DropPlacement } | null>(null);
  // Role names are unique per organization, case-insensitively (the
  // membership service enforces this on lower(name)).
  const newRoleNameTakenBy = (() => {
    const trimmed = newRoleName.trim().toLowerCase();
    if (!trimmed) {
      return null;
    }
    return roles.find((role) => role.name.trim().toLowerCase() === trimmed)?.name ?? null;
  })();

  // Hierarchy is enforced server-side but not displayed. Position 0 is
  // highest rank (Owner), 1000000 is lowest (@everyone). A role can be
  // reordered only when the caller holds org.roles.manage and the role
  // sits strictly below the caller's highest role (higher position number,
  // excluding @everyone), matching the membership service's ReorderRoles
  // contract.
  const myHighestPosition =
    members.find((member) => member.internal_id === currentUserId)?.highest_position ?? null;
  const isRoleMovable = (role: Role) =>
    canManageRoles &&
    myHighestPosition !== null &&
    !role.is_everyone &&
    role.position > myHighestPosition;
  // Displayed ascending by position: Owner (0) at the top, @everyone
  // (1000000) at the bottom. `draftRoles` stores this displayed order
  // while reordering.
  const serverDisplayRoles = [...roles];
  const displayedRoles = draftRoles ?? serverDisplayRoles;
  const roleOrderDirty =
    draftRoles !== null &&
    draftRoles.some((role, index) => role.role_id !== serverDisplayRoles[index]?.role_id);
  const movableRolesInOrder = displayedRoles.filter(isRoleMovable);
  const showReorderColumn = canManageRoles && movableRolesInOrder.length >= 2;
  // A role is editable when the caller manages roles and it sits below
  // the caller's highest role (higher position number). @everyone
  // (position 1000000) qualifies; its name is locked by the service,
  // handled in the edit dialog.
  const isRoleEditable = (role: Role) =>
    canManageRoles && myHighestPosition !== null && role.position > myHighestPosition;
  const showEditColumn = canManageRoles && roles.some(isRoleEditable);
  const showActionsColumn = showReorderColumn || showEditColumn;
  const editNameTakenBy = (() => {
    if (!editTargetRole || editTargetRole.is_everyone) {
      return null;
    }
    const trimmed = editRoleName.trim().toLowerCase();
    if (!trimmed) {
      return null;
    }
    return (
      roles.find(
        (role) =>
          role.role_id !== editTargetRole.role_id &&
          role.name.trim().toLowerCase() === trimmed,
      )?.name ?? null
    );
  })();
  const editUnchanged =
    editTargetRole !== null &&
    (editTargetRole.is_everyone || editRoleName.trim() === editTargetRole.name) &&
    editRolePermissions.length === editTargetRole.permissions.length &&
    editRolePermissions.every((code) => editTargetRole.permissions.includes(code));
  const [canDeleteEntities, setCanDeleteEntities] = useState(false);
  const [canUpdateEntities, setCanUpdateEntities] = useState(false);
  const [deleteEntityTarget, setDeleteEntityTarget] = useState<EntityWithFields | null>(null);
  const [deletingEntity, setDeletingEntity] = useState(false);

  async function handleDeleteEntity() {
    const target = deleteEntityTarget;
    if (!target || deletingEntity) {
      return;
    }
    setDeletingEntity(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/entities/${target.id}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to delete entity");
      }
      setEntities((current) => current.filter((entity) => entity.id !== target.id));
      setDeleteEntityTarget(null);
      add({
        title: "Success",
        description: `Entity "${target.display_name}" deleted`,
        type: "success",
      });
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to delete entity",
        type: "error",
      });
    } finally {
      setDeletingEntity(false);
    }
  }

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [orgRes, membersRes, invitationsRes, rolesRes, entitiesRes, permissionsRes] = await Promise.all([
          fetch(`/api/organizations/${organizationId}`),
          fetch(`/api/organizations/${organizationId}/members`),
          fetch(`/api/organizations/${organizationId}/invitations`),
          fetch(`/api/organizations/${organizationId}/roles`),
          fetch(`/api/organizations/${organizationId}/entities`),
          fetch(`/api/organizations/${organizationId}/permissions`),
        ]);
        if (!cancelled && orgRes.ok) {
          setOrganization(await orgRes.json());
        } else if (!cancelled) {
          setLoadError("Organization not found or you are not a member of it.");
        }
        if (!cancelled && membersRes.ok) {
          const data = await membersRes.json();
          setMembers(data.members || []);
          setCanManageMembers(Boolean(data.canManageMembers));
          setCanAssignRoles(Boolean(data.canAssignRoles));
          setCurrentUserId(data.currentUserId ?? null);
        }
        if (!cancelled && invitationsRes.ok) {
          const data = await invitationsRes.json();
          setInvitations(data.invitations || []);
        }
        if (!cancelled && rolesRes.ok) {
          const data = await rolesRes.json();
          setRoles(data.roles || []);
          setCanManageRoles(Boolean(data.canManageRoles));
        }
        if (!cancelled && entitiesRes.ok) {
          const data = await entitiesRes.json();
          setEntities(data.entities || []);
          setCanDeleteEntities(Boolean(data.canDeleteEntities));
          setCanUpdateEntities(Boolean(data.canUpdateEntities));
        }
        if (!cancelled && permissionsRes.ok) {
          const data = await permissionsRes.json();
          setPermissionCatalogue(data.permissions || []);
          setEffectivePermissions(Array.isArray(data.effectivePermissions) ? data.effectivePermissions : null);
        }
      } catch {
        if (!cancelled) {
          setLoadError(
            "Failed to load organization. Check that the membership service is running, then refresh the page.",
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  const fetchInvitations = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/invitations`);
      if (response.ok) {
        const data = await response.json();
        setInvitations(data.invitations || []);
      }
    } catch {
      // Refresh is best-effort; the invite handler surfaces its own result.
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`/api/organizations/${organizationId}/invitations`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: inviteEmail, role_ids: inviteRoleIds }),
      });
      if (!response.ok) throw new Error("Failed to create invitation");
      await fetchInvitations();
      setInviteOpen(false);
      setInviteEmail("");
      setInviteRoleIds([]);
      add({ title: "Success", description: "Invitation sent", type: "success" });
    } catch {
      add({ title: "Error", description: "Failed to create invitation", type: "error" });
    }
  };

  const refreshMembers = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/members`);
      if (response.ok) {
        const data = await response.json();
        setMembers(data.members || []);
        setCanManageMembers(Boolean(data.canManageMembers));
        setCanAssignRoles(Boolean(data.canAssignRoles));
        setCurrentUserId(data.currentUserId ?? null);
      }
    } catch {
      // Best-effort refresh; the triggering action already reported its result.
    }
  };

  const openEditRoles = async (member: Member) => {
    setEditTarget(member);
    setSelectedRoleIds(member.roles.map((role) => role.role_id));
    if (allRoles.length === 0) {
      try {
        const response = await fetch(`/api/organizations/${organizationId}/roles`);
        if (response.ok) {
          const data = await response.json();
          setAllRoles(data.roles || []);
        }
      } catch {
        // Roles list stays empty; save will surface any server error.
      }
    }
  };

  const handleSaveRoles = async () => {
    if (!editTarget) {
      return;
    }
    const currentIds = editTarget.roles.map((role) => role.role_id);
    const addRoleIds = selectedRoleIds.filter((id) => !currentIds.includes(id));
    const removeRoleIds = currentIds.filter((id) => !selectedRoleIds.includes(id));
    setSavingRoles(true);
    try {
      const response = await fetch(`/api/organizations/${organizationId}/members/${editTarget.internal_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ add_role_ids: addRoleIds, remove_role_ids: removeRoleIds }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to update roles");
      }
      setEditTarget(null);
      add({ title: "Success", description: "Roles updated", type: "success" });
      await refreshMembers();
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to update roles",
        type: "error",
      });
    } finally {
      setSavingRoles(false);
    }
  };

  const handleKick = async () => {
    if (!kickTarget) {
      return;
    }
    setKicking(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/members/${kickTarget.internal_id}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to kick member");
      }
      setKickTarget(null);
      add({ title: "Success", description: "Member removed from organization", type: "success" });
      await refreshMembers();
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to kick member",
        type: "error",
      });
    } finally {
      setKicking(false);
    }
  };

  const loadPermissionCatalogue = async (force = false) => {
    if (!force && (permissionCatalogue !== null || catalogueLoading)) {
      return;
    }
    setCatalogueLoading(true);
    setCatalogueError(null);
    try {
      const response = await fetch(`/api/organizations/${organizationId}/permissions`);
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to load permissions");
      }
      setPermissionCatalogue(data.permissions || []);
      setEffectivePermissions(Array.isArray(data.effectivePermissions) ? data.effectivePermissions : null);
    } catch (err) {
      setCatalogueError(
        err instanceof Error ? err.message : "Failed to load permissions",
      );
    } finally {
      setCatalogueLoading(false);
    }
  };

  const refreshRoles = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/roles`);
      if (response.ok) {
        const data = await response.json();
        setRoles(data.roles || []);
        setCanManageRoles(Boolean(data.canManageRoles));
        // Server order is authoritative after an external change (e.g.
        // role creation); any unsaved reorder draft is dropped.
        setDraftRoles(null);
      }
    } catch {
      // Best-effort refresh; the create handler already reported its result.
    }
  };

  const moveRole = (roleId: string, direction: -1 | 1) => {
    if (savingRoleOrder) {
      return;
    }
    const base = displayedRoles;
    const index = base.findIndex((role) => role.role_id === roleId);
    const targetIndex = index + direction;
    if (index === -1 || targetIndex < 0 || targetIndex >= base.length) {
      return;
    }
    if (!isRoleMovable(base[index]) || !isRoleMovable(base[targetIndex])) {
      return;
    }
    const next = [...base];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    // Moving back to the server order clears the unsaved-changes state.
    const backToServerOrder = next.every(
      (role, i) => role.role_id === serverDisplayRoles[i]?.role_id,
    );
    setDraftRoles(backToServerOrder ? null : next);
  };

  const clearDragState = () => {
    setDraggedRoleId(null);
    setDropTarget(null);
  };

  const handleRoleDragStart = (e: React.DragEvent, roleId: string) => {
    e.dataTransfer.setData("text/plain", roleId);
    e.dataTransfer.effectAllowed = "move";
    // Drag a ghost of the whole row, grabbed at the handle: the offset
    // must be the pointer's position within the row, otherwise the
    // full-width ghost renders off-screen from the right-hand grip.
    const row = (e.currentTarget as HTMLElement).closest("tr");
    if (row) {
      const rect = row.getBoundingClientRect();
      e.dataTransfer.setDragImage(row, e.clientX - rect.left, e.clientY - rect.top);
    }
    setDraggedRoleId(roleId);
  };

  const dropPlacementForEvent = (e: React.DragEvent): DropPlacement => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    return e.clientY < rect.top + rect.height / 2 ? "before" : "after";
  };

  const handleRoleDragOver = (e: React.DragEvent, role: Role) => {
    if (!draggedRoleId || savingRoleOrder) {
      return;
    }
    if (role.role_id === draggedRoleId || !isRoleMovable(role)) {
      if (dropTarget) {
        setDropTarget(null);
      }
      return;
    }
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const placement = dropPlacementForEvent(e);
    setDropTarget((prev) =>
      prev?.roleId === role.role_id && prev.placement === placement
        ? prev
        : { roleId: role.role_id, placement },
    );
  };

  const handleRoleDragLeave = (e: React.DragEvent, role: Role) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
      return;
    }
    if (dropTarget?.roleId === role.role_id) {
      setDropTarget(null);
    }
  };

  const handleRoleDrop = (e: React.DragEvent, role: Role) => {
    e.preventDefault();
    const draggedId = draggedRoleId;
    const placement =
      dropTarget?.roleId === role.role_id ? dropTarget.placement : dropPlacementForEvent(e);
    clearDragState();
    if (!draggedId || savingRoleOrder) {
      return;
    }
    const next = moveRoleTo(displayedRoles, draggedId, role.role_id, placement, isRoleMovable);
    if (!next) {
      return;
    }
    const backToServerOrder = next.every(
      (r, i) => r.role_id === serverDisplayRoles[i]?.role_id,
    );
    setDraftRoles(backToServerOrder ? null : next);
  };

  const handleSaveRoleOrder = async () => {
    if (!roleOrderDirty || savingRoleOrder) {
      return;
    }
    // The service expects lowest-first; the display is highest-first.
    const roleIds = [...movableRolesInOrder].reverse().map((role) => role.role_id);
    setSavingRoleOrder(true);
    try {
      const response = await fetch(`/api/organizations/${organizationId}/roles/reorder`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role_ids: roleIds }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to save role order");
      }
      setRoles(data.roles || []);
      setDraftRoles(null);
      add({ title: "Success", description: "Role order saved", type: "success" });
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to save role order",
        type: "error",
      });
    } finally {
      setSavingRoleOrder(false);
    }
  };

  const handleDiscardRoleOrder = () => {
    setDraftRoles(null);
    clearDragState();
  };

  const openCreateRole = () => {
    setCreateRoleOpen(true);
    void loadPermissionCatalogue();
  };

  const closeCreateRole = () => {
    setCreateRoleOpen(false);
    setNewRoleName("");
    setNewRolePermissions([]);
    setRoleNameServerError(null);
  };

  const handleNewRoleNameChange = (value: string) => {
    setRoleNameServerError(null);
    setNewRoleName(value);
  };

  // New roles start at the lowest hierarchy, directly above @everyone.
  // The service assigns the lowest free slot, which may not be the very
  // bottom when lower slots are occupied, so after creation we reorder
  // the manageable segment with the new role first (lowest).
  const placeNewRoleAtLowestPosition = async (createdRole: Role | undefined, displayName: string) => {
    try {
      await refreshRoles();
      add({ title: "Success", description: `Role "${displayName}" created`, type: "success" });
    } catch {
      add({
        title: "Role created",
        description: "The role was created, but failed to refresh the role list.",
        type: "info",
      });
    }
  };

  const togglePermission = (code: string, checked: boolean) => {
    setNewRolePermissions((current) =>
      checked
        ? current.includes(code)
          ? current
          : [...current, code]
        : current.filter((selected) => selected !== code),
    );
  };

  const toggleEditPermission = (code: string, checked: boolean) => {
    setEditRolePermissions((current) =>
      checked
        ? current.includes(code)
          ? current
          : [...current, code]
        : current.filter((selected) => selected !== code),
    );
  };

  const setEditGroupPermissions = (codes: string[], select: boolean) => {
    setEditRolePermissions((current) =>
      select
        ? [...new Set([...current, ...codes])]
        : current.filter((code) => !codes.includes(code)),
    );
  };

  const openEditRole = (role: Role) => {
    setEditTargetRole(role);
    setEditRoleName(role.name);
    setEditRolePermissions([...role.permissions]);
    setEditRoleNameServerError(null);
    void loadPermissionCatalogue();
  };

  const closeEditRole = () => {
    setEditTargetRole(null);
    setEditRoleNameServerError(null);
  };

  const handleEditRoleNameChange = (value: string) => {
    setEditRoleNameServerError(null);
    setEditRoleName(value);
  };

  const handleSaveEditRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = editTargetRole;
    if (!target || savingEditRole || editUnchanged) {
      return;
    }
    const name = editRoleName.trim();
    if (!target.is_everyone && !name) {
      return;
    }
    if (editNameTakenBy) {
      setEditRoleNameServerError(
        `A role named "${editNameTakenBy}" already exists. Choose a different name.`,
      );
      return;
    }
    setSavingEditRole(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/roles/${target.role_id}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...(target.is_everyone ? {} : { name }),
            permissions: editRolePermissions,
          }),
        },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409 || data?.code === "ROLE_NAME_EXISTS") {
          setEditRoleNameServerError(
            data?.error || `A role named "${name}" already exists. Choose a different name.`,
          );
          return;
        }
        throw new Error(data?.details || data?.error || "Failed to update role");
      }
      const updated = data.role as Role;
      setRoles((current) => current.map((role) => (role.role_id === updated.role_id ? updated : role)));
      setDraftRoles((current) =>
        current ? current.map((role) => (role.role_id === updated.role_id ? updated : role)) : current,
      );
      add({ title: "Success", description: `Role "${updated.name}" updated`, type: "success" });
      closeEditRole();
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to update role",
        type: "error",
      });
    } finally {
      setSavingEditRole(false);
    }
  };

  const openDeleteRole = (role: Role) => {
    setDeleteTargetRole(role);
  };

  const closeDeleteRole = () => {
    setDeleteTargetRole(null);
  };

  const handleDeleteRole = async () => {
    const target = deleteTargetRole;
    if (!target || deletingRole) {
      return;
    }
    setDeletingRole(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/roles/${target.role_id}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to delete role");
      }
      setRoles((current) => current.filter((role) => role.role_id !== target.role_id));
      setDraftRoles((current) =>
        current ? current.filter((role) => role.role_id !== target.role_id) : current,
      );
      add({ title: "Success", description: `Role "${target.name}" deleted`, type: "success" });
      closeDeleteRole();
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to delete role",
        type: "error",
      });
    } finally {
      setDeletingRole(false);
    }
  };

  const handleCreateRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newRoleName.trim();
    if (!name || creatingRole) {
      return;
    }
    if (newRoleNameTakenBy) {
      setRoleNameServerError(
        `A role named "${newRoleNameTakenBy}" already exists. Choose a different name.`,
      );
      return;
    }
    setCreatingRole(true);
    try {
      const response = await fetch(`/api/organizations/${organizationId}/roles`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, permissions: newRolePermissions }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 409 || data?.code === "ROLE_NAME_EXISTS") {
          // Shown inline under the Name field by the dialog; no toast.
          setRoleNameServerError(
            data?.error || `A role named "${name}" already exists. Choose a different name.`,
          );
          return;
        }
        throw new Error(data?.details || data?.error || "Failed to create role");
      }
      const createdRole = data.role as Role | undefined;
      closeCreateRole();
      await placeNewRoleAtLowestPosition(createdRole, name);
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to create role",
        type: "error",
      });
    } finally {
      setCreatingRole(false);
    }
  };

  const selectedEntity =
    entities.find((entity) => entity.name === entityParam) ?? null;

  const isPermissionUnavailable = (code: string) =>
    effectivePermissions !== null && !effectivePermissions.includes(code);
  const grantablePermissionCodes = (permissionCatalogue ?? [])
    .filter((entry) => !isPermissionUnavailable(entry.code))
    .map((entry) => entry.code);
  const administratorPresetActive =
    grantablePermissionCodes.length > 0 &&
    grantablePermissionCodes.every((code) => newRolePermissions.includes(code));

  const toggleAdministratorPreset = () => {
    setNewRolePermissions(administratorPresetActive ? [] : grantablePermissionCodes);
  };

  const editAdministratorPresetActive =
    grantablePermissionCodes.length > 0 &&
    grantablePermissionCodes.every((code) => editRolePermissions.includes(code));
  const toggleEditAdministratorPreset = () => {
    // Preserve permissions the editor doesn't hold but the role already
    // has; the preset only adds everything grantable.
    setEditRolePermissions((current) =>
      editAdministratorPresetActive
        ? []
        : [...new Set([...current, ...grantablePermissionCodes])],
    );
  };

  const setGroupPermissions = (codes: string[], select: boolean) => {
    setNewRolePermissions((current) => {
      if (select) {
        return [...new Set([...current, ...codes])];
      }
      return current.filter((code) => !codes.includes(code));
    });
  };

  if (loading) {
    return (
      <div className="space-y-6 p-4">
        <Skeleton className="h-7 w-60" />
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardContent className="space-y-4">
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-4">
              <Skeleton className="h-20 w-full" />
            </CardContent>
          </Card>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 p-4">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/organizations")}
          aria-label="Back to organizations"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">{organization?.name}</h1>
          <p className="text-sm text-muted-foreground">
            {organization?.slug ? `@${organization.slug}` : "No slug"} • {organization?.status}
          </p>
        </div>
      </div>

      {loadError && (
            <Alert variant="destructive">
              <AlertCircle />
              <AlertTitle>Couldn&apos;t load organization</AlertTitle>
              <AlertDescription>{loadError}</AlertDescription>
            </Alert>
          )}

          {activeSection === "overview" && (
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Organization Info</CardTitle>
                  <CardDescription>Basic details about this organization</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Name</span>
                    <span className="font-medium">{organization?.name}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Slug</span>
                    <span className="font-medium font-mono">{organization?.slug ? `@${organization.slug}` : "Not set"}</span>
                  </div>
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Status</span>
                    <Badge variant={organization?.status === "active" ? "default" : "secondary"}>
                      {organization?.status}
                    </Badge>
                  </div>
                  <div className="flex justify-between py-2 border-b">
                    <span className="text-muted-foreground">Created</span>
                    <span className="font-medium">{organization?.created_at ? new Date(organization.created_at).toLocaleDateString() : "Unknown"}</span>
                  </div>
                  <div className="flex justify-between py-2">
                    <span className="text-muted-foreground">Updated</span>
                    <span className="font-medium">{organization?.updated_at ? new Date(organization.updated_at).toLocaleDateString() : "Unknown"}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Quick Stats</CardTitle>
                  <CardDescription>Member and invitation counts</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3">
                  <div className="p-4 bg-muted/50 rounded-lg text-center">
                    <div className="text-3xl font-bold">{members.length}</div>
                    <div className="text-sm text-muted-foreground">Total Members</div>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg text-center">
                    <div className="text-3xl font-bold">{invitations.filter(i => i.status === "pending").length}</div>
                    <div className="text-sm text-muted-foreground">Pending Invitations</div>
                  </div>
                  <div className="p-4 bg-muted/50 rounded-lg text-center">
                    <div className="text-3xl font-bold">{roles.length}</div>
                    <div className="text-sm text-muted-foreground">Roles</div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {activeSection === "members" && (
            <MembersTable
              members={members}
              canManageMembers={canManageMembers}
              canAssignRoles={canAssignRoles}
              currentUserId={currentUserId}
              organizationId={organizationId}
              onEditRoles={openEditRoles}
              onKick={(member) => setKickTarget(member)}
            />
          )}

          {activeSection === "roles" && (
            <RolesTable
              roles={roles}
              displayedRoles={displayedRoles}
              canManageRoles={canManageRoles}
              isRoleMovable={isRoleMovable}
              isRoleEditable={isRoleEditable}
              showActionsColumn={showActionsColumn}
              showReorderColumn={showReorderColumn}
              showEditColumn={showEditColumn}
              permissionCatalogue={permissionCatalogue}
              roleOrderDirty={roleOrderDirty}
              savingRoleOrder={savingRoleOrder}
              draggedRoleId={draggedRoleId}
              dropTarget={dropTarget}
              onCreateRole={openCreateRole}
              onEditRole={openEditRole}
              onDeleteRole={openDeleteRole}
              onSaveRoleOrder={handleSaveRoleOrder}
              onDiscardRoleOrder={handleDiscardRoleOrder}
              onDragStart={handleRoleDragStart}
              onDragOver={handleRoleDragOver}
              onDragLeave={handleRoleDragLeave}
              onDrop={handleRoleDrop}
              onMoveRole={moveRole}
              onClearDragState={clearDragState}
            />
          )}

          {activeSection === "invitations" && (
            <InvitationsTable invitations={invitations} onInvite={() => setInviteOpen(true)} />
          )}

          {activeSection === "entities" && (
            <EntitiesView
              entities={entities}
              selectedEntity={selectedEntity}
              organizationId={organizationId}
              onCreateEntity={() => router.push(`/organizations/${organizationId}/entities/new`)}
              canDeleteEntities={canDeleteEntities}
              onDeleteEntity={(entity) => setDeleteEntityTarget(entity)}
              canUpdateEntities={canUpdateEntities}
              onEditEntity={(entity) =>
                router.push(`/organizations/${organizationId}/entities/${entity.name}/edit`)
              }
            />
          )}

          {activeSection === "settings" && (
            <OrganizationSettings organization={organization} />
          )}

          <InviteDialog
            open={inviteOpen}
            allRoles={roles}
            inviteEmail={inviteEmail}
            inviteRoleIds={inviteRoleIds}
            saving={false}
            onOpenChange={setInviteOpen}
            onEmailChange={setInviteEmail}
            onRoleToggle={(roleId) =>
              setInviteRoleIds((current) =>
                current.includes(roleId)
                  ? current.filter((id) => id !== roleId)
                  : [...current, roleId],
              )
            }
            onSubmit={handleInvite}
          />

      {activeSection === "roles" && roleOrderDirty && (
        <RoleOrderSaveBar
          saving={savingRoleOrder}
          onSave={() => void handleSaveRoleOrder()}
          onDiscard={handleDiscardRoleOrder}
        />
      )}

      <EditRoleDialog
        open={editTargetRole !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeEditRole();
          }
        }}
        roleName={editTargetRole?.name ?? null}
        nameLocked={editTargetRole?.is_everyone ?? false}
        name={editRoleName}
        onNameChange={handleEditRoleNameChange}
        nameTakenBy={editNameTakenBy}
        nameServerError={editRoleNameServerError}
        selectedPermissions={editRolePermissions}
        onTogglePermission={toggleEditPermission}
        onSetGroupPermissions={setEditGroupPermissions}
        catalogue={permissionCatalogue}
        effectivePermissions={effectivePermissions}
        catalogueLoading={catalogueLoading}
        catalogueError={catalogueError}
        onRetryCatalogue={() => void loadPermissionCatalogue(true)}
        administratorPresetActive={editAdministratorPresetActive}
        onToggleAdministratorPreset={toggleEditAdministratorPreset}
        unchanged={editUnchanged}
        saving={savingEditRole}
        onSubmit={(e) => void handleSaveEditRole(e)}
      />

      <DeleteRoleDialog
        open={deleteTargetRole !== null}
        onOpenChange={(open) => {
          if (!open) {
            closeDeleteRole();
          }
        }}
        role={deleteTargetRole}
        deleting={deletingRole}
        onDelete={() => void handleDeleteRole()}
      />

      <CreateRoleDialog
        open={createRoleOpen}
        onOpenChange={(open) => {
          if (open) {
            setCreateRoleOpen(true);
          } else {
            closeCreateRole();
          }
        }}
        name={newRoleName}
        onNameChange={handleNewRoleNameChange}
        nameTakenBy={newRoleNameTakenBy}
        nameServerError={roleNameServerError}
        selectedPermissions={newRolePermissions}
        onTogglePermission={togglePermission}
        onSetGroupPermissions={setGroupPermissions}
        catalogue={permissionCatalogue}
        effectivePermissions={effectivePermissions}
        catalogueLoading={catalogueLoading}
        catalogueError={catalogueError}
        onRetryCatalogue={() => void loadPermissionCatalogue(true)}
        administratorPresetActive={administratorPresetActive}
        onToggleAdministratorPreset={toggleAdministratorPreset}
        creating={creatingRole}
        onSubmit={(e) => void handleCreateRole(e)}
      />

      <DeleteEntityDialog
        open={deleteEntityTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteEntityTarget(null);
          }
        }}
        entity={deleteEntityTarget}
        deleting={deletingEntity}
        onDelete={() => void handleDeleteEntity()}
      />

      <EditMemberRolesDialog
        open={editTarget !== null}
        memberName={editTarget?.name ?? null}
        allRoles={allRoles}
        selectedRoleIds={selectedRoleIds}
        canAssignRoles={canAssignRoles}
        saving={savingRoles}
        onOpenChange={(open) => {
          if (!open && !savingRoles) {
            setEditTarget(null);
          }
        }}
        onRoleToggle={(roleId) =>
          setSelectedRoleIds((current) =>
            current.includes(roleId)
              ? current.filter((id) => id !== roleId)
              : [...current, roleId],
          )
        }
        onSave={() => void handleSaveRoles()}
        onCancel={() => setEditTarget(null)}
      />

      <KickDialog
        open={kickTarget !== null}
        memberName={kickTarget?.name ?? null}
        kicking={kicking}
        onOpenChange={(open) => {
          if (!open) {
            setKickTarget(null);
          }
        }}
        onKick={() => void handleKick()}
      />
    </div>
  );
}
