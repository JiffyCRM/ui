import { useState } from "react";

import { useToastManager } from "@/components/ui/toast";
import type { PermissionCatalogueEntry } from "@/lib/permissions";
import type { Role } from "@/features/organization/org-types";
import { roleNameTakenBy } from "./role-utils";

interface RoleDialogsCatalogue {
  permissionCatalogue: PermissionCatalogueEntry[] | null;
  effectivePermissions: string[] | null;
  catalogueLoading: boolean;
  catalogueError: string | null;
  loadPermissionCatalogue: (force?: boolean) => Promise<void>;
}

interface UseRoleDialogsArgs {
  organizationId: string;
  roles: Role[];
  /** Local role-list updater (the section owns the list state). */
  onRolesChange: (updater: (current: Role[]) => Role[]) => void;
  /** Full refresh after mutations that move roles server-side. */
  onRefreshRoles: () => Promise<void>;
  catalogue: RoleDialogsCatalogue;
}

/**
 * State and handlers for the role create, edit, and delete dialogs,
 * including the permission-picker selections and their administrator
 * presets. The section renders the dialogs from the returned values.
 */
export function useRoleDialogs({
  organizationId,
  roles,
  onRolesChange,
  onRefreshRoles,
  catalogue,
}: UseRoleDialogsArgs) {
  const { add } = useToastManager();
  const {
    permissionCatalogue,
    effectivePermissions,
    catalogueLoading,
    catalogueError,
    loadPermissionCatalogue,
  } = catalogue;

  const [createRoleOpen, setCreateRoleOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState("");
  const [newRolePermissions, setNewRolePermissions] = useState<string[]>([]);
  const [roleNameServerError, setRoleNameServerError] = useState<string | null>(null);
  const [creatingRole, setCreatingRole] = useState(false);

  const [editTargetRole, setEditTargetRole] = useState<Role | null>(null);
  const [editRoleName, setEditRoleName] = useState("");
  const [editRolePermissions, setEditRolePermissions] = useState<string[]>([]);
  const [editRoleNameServerError, setEditRoleNameServerError] = useState<string | null>(null);
  const [savingEditRole, setSavingEditRole] = useState(false);

  const [deleteTargetRole, setDeleteTargetRole] = useState<Role | null>(null);
  const [deletingRole, setDeletingRole] = useState(false);

  const newRoleNameTakenBy = roleNameTakenBy(roles, newRoleName);
  const editNameTakenBy = editTargetRole
    ? roleNameTakenBy(roles, editRoleName, editTargetRole.role_id)
    : null;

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

  const setGroupPermissions = (codes: string[], select: boolean) => {
    setNewRolePermissions((current) => {
      if (select) {
        return [...new Set([...current, ...codes])];
      }
      return current.filter((code) => !codes.includes(code));
    });
  };

  const setEditGroupPermissions = (codes: string[], select: boolean) => {
    setEditRolePermissions((current) =>
      select
        ? [...new Set([...current, ...codes])]
        : current.filter((code) => !codes.includes(code)),
    );
  };

  const editUnchanged =
    editTargetRole !== null &&
    (editTargetRole.is_everyone || editRoleName.trim() === editTargetRole.name) &&
    editRolePermissions.length === editTargetRole.permissions.length &&
    editRolePermissions.every((code) => editTargetRole.permissions.includes(code));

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
      await onRefreshRoles();
      add({ title: "Success", description: `Role "${displayName}" created`, type: "success" });
    } catch {
      add({
        title: "Role created",
        description: "The role was created, but failed to refresh the role list.",
        type: "info",
      });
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
      onRolesChange((current) =>
        current.map((role) => (role.role_id === updated.role_id ? updated : role)),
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
      onRolesChange((current) =>
        current.filter((role) => role.role_id !== target.role_id),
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

  return {
    // Create dialog
    createRoleOpen,
    newRoleName,
    newRolePermissions,
    roleNameServerError,
    newRoleNameTakenBy,
    administratorPresetActive,
    creatingRole,
    openCreateRole,
    closeCreateRole,
    handleNewRoleNameChange,
    togglePermission,
    setGroupPermissions,
    toggleAdministratorPreset,
    handleCreateRole,
    // Edit dialog
    editTargetRole,
    editRoleName,
    editRolePermissions,
    editRoleNameServerError,
    editNameTakenBy,
    editAdministratorPresetActive,
    editUnchanged,
    savingEditRole,
    openEditRole,
    closeEditRole,
    handleEditRoleNameChange,
    toggleEditPermission,
    setEditGroupPermissions,
    toggleEditAdministratorPreset,
    handleSaveEditRole,
    // Delete dialog
    deleteTargetRole,
    deletingRole,
    openDeleteRole,
    closeDeleteRole,
    handleDeleteRole,
    // Catalogue passthroughs for the pickers
    permissionCatalogue,
    effectivePermissions,
    catalogueLoading,
    catalogueError,
    retryCatalogue: () => void loadPermissionCatalogue(true),
  };
}