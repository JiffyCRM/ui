"use client";

import { useEffect, useState } from "react";

import { useToastManager } from "@/components/ui/toast";
import { OrgHeader } from "@/features/organization/org-header";
import type { Member, Role } from "@/features/organization/org-types";
import { useOrganization } from "@/features/organization/use-organization";
import { CreateRoleDialog } from "./create-role-dialog";
import { DeleteRoleDialog } from "./delete-role-dialog";
import { EditRoleDialog } from "./edit-role-dialog";
import { RoleOrderSaveBar } from "./role-order-save-bar";
import { RolesTable } from "./roles-table";
import { usePermissionCatalogue } from "./use-permission-catalogue";
import { useRoleDialogs } from "./use-role-dialogs";
import { useRoleOrder } from "./use-role-order";

interface RolesSectionProps {
  organizationId: string;
}

/**
 * The roles page: role list with drag reordering plus create, edit, and
 * delete dialogs. List loading, reordering, catalogue loading, and the
 * dialogs each live in their own hook; this component composes them.
 */
export function RolesSection({ organizationId }: RolesSectionProps) {
  const { add } = useToastManager();
  const { organization, loading: orgLoading, error: orgError } = useOrganization(organizationId);

  const [roles, setRoles] = useState<Role[]>([]);
  const [loading, setLoading] = useState(true);
  const [canManageRoles, setCanManageRoles] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const [rolesRes, membersRes] = await Promise.all([
          fetch(`/api/organizations/${organizationId}/roles`),
          fetch(`/api/organizations/${organizationId}/members`),
        ]);
        const rolesData = rolesRes.ok ? await rolesRes.json() : null;
        const membersData = membersRes.ok ? await membersRes.json() : null;
        if (cancelled) {
          return;
        }
        setRoles(rolesData?.roles || []);
        setCanManageRoles(Boolean(rolesData?.canManageRoles));
        setMembers(membersData?.members || []);
        setCurrentUserId(membersData?.currentUserId ?? null);
      } catch {
        // The table renders its empty state; refresh actions surface errors.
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

  const catalogue = usePermissionCatalogue(organizationId);

  // Hierarchy is enforced server-side but not displayed. Position 0 is
  // highest rank (Owner), 1000000 is lowest (@everyone). A role can be
  // reordered or edited only when the caller holds org.roles.manage and
  // the role sits strictly below the caller's highest role (higher position
  // number, excluding @everyone). @everyone qualifies for editing; its name
  // is locked by the service, handled in the edit dialog.
  const myHighestPosition =
    members.find((member) => member.internal_id === currentUserId)?.highest_position ?? null;
  const isRoleMovable = (role: Role) =>
    canManageRoles &&
    myHighestPosition !== null &&
    !role.is_everyone &&
    role.position > myHighestPosition;
  const isRoleEditable = (role: Role) =>
    canManageRoles && myHighestPosition !== null && role.position > myHighestPosition;

  const order = useRoleOrder({
    organizationId,
    roles,
    isRoleMovable,
    onSaved: (savedRoles) => {
      setRoles(savedRoles);
      add({ title: "Success", description: "Role order saved", type: "success" });
    },
    onError: (message) => add({ title: "Error", description: message, type: "error" }),
  });

  const showReorderColumn = canManageRoles && order.movableRolesInOrder.length >= 2;
  const showEditColumn = canManageRoles && roles.some(isRoleEditable);
  const showActionsColumn = showReorderColumn || showEditColumn;

  const refreshRoles = async () => {
    try {
      const response = await fetch(`/api/organizations/${organizationId}/roles`);
      if (response.ok) {
        const data = await response.json();
        setRoles(data.roles || []);
        setCanManageRoles(Boolean(data.canManageRoles));
        // Server order is authoritative after an external change (e.g.
        // role creation); any unsaved reorder draft is dropped.
        order.handleDiscardRoleOrder();
      }
    } catch {
      // Best-effort refresh; the create handler already reported its result.
    }
  };

  const dialogs = useRoleDialogs({
    organizationId,
    roles,
    onRolesChange: (updater) => {
      setRoles(updater);
      order.applyToDraft(updater);
    },
    onRefreshRoles: refreshRoles,
    catalogue,
  });

  if (loading || orgLoading) {
    return null; // OrgHeader renders its own skeleton while loading.
  }

  return (
    <>
      <OrgHeader organization={organization} loading={orgLoading} error={orgError} />

      <RolesTable
        roles={roles}
        displayedRoles={order.displayedRoles}
        canManageRoles={canManageRoles}
        isRoleMovable={isRoleMovable}
        isRoleEditable={isRoleEditable}
        showActionsColumn={showActionsColumn}
        showReorderColumn={showReorderColumn}
        showEditColumn={showEditColumn}
        permissionCatalogue={catalogue.permissionCatalogue}
        roleOrderDirty={order.roleOrderDirty}
        savingRoleOrder={order.savingRoleOrder}
        draggedRoleId={order.draggedRoleId}
        dropTarget={order.dropTarget}
        onCreateRole={dialogs.openCreateRole}
        onEditRole={dialogs.openEditRole}
        onDeleteRole={dialogs.openDeleteRole}
        onSaveRoleOrder={order.handleSaveRoleOrder}
        onDiscardRoleOrder={order.handleDiscardRoleOrder}
        onDragStart={order.handleRoleDragStart}
        onDragOver={order.handleRoleDragOver}
        onDragLeave={order.handleRoleDragLeave}
        onDrop={order.handleRoleDrop}
        onMoveRole={order.moveRole}
        onClearDragState={order.clearDragState}
      />

      {order.roleOrderDirty && (
        <RoleOrderSaveBar
          saving={order.savingRoleOrder}
          onSave={() => void order.handleSaveRoleOrder()}
          onDiscard={order.handleDiscardRoleOrder}
        />
      )}

      <EditRoleDialog
        open={dialogs.editTargetRole !== null}
        onOpenChange={(open) => {
          if (!open) {
            dialogs.closeEditRole();
          }
        }}
        roleName={dialogs.editTargetRole?.name ?? null}
        nameLocked={dialogs.editTargetRole?.is_everyone ?? false}
        name={dialogs.editRoleName}
        onNameChange={dialogs.handleEditRoleNameChange}
        nameTakenBy={dialogs.editNameTakenBy}
        nameServerError={dialogs.editRoleNameServerError}
        selectedPermissions={dialogs.editRolePermissions}
        onTogglePermission={dialogs.toggleEditPermission}
        onSetGroupPermissions={dialogs.setEditGroupPermissions}
        catalogue={catalogue.permissionCatalogue}
        effectivePermissions={catalogue.effectivePermissions}
        catalogueLoading={catalogue.catalogueLoading}
        catalogueError={catalogue.catalogueError}
        onRetryCatalogue={dialogs.retryCatalogue}
        administratorPresetActive={dialogs.editAdministratorPresetActive}
        onToggleAdministratorPreset={dialogs.toggleEditAdministratorPreset}
        unchanged={dialogs.editUnchanged}
        saving={dialogs.savingEditRole}
        onSubmit={(e) => void dialogs.handleSaveEditRole(e)}
      />

      <DeleteRoleDialog
        open={dialogs.deleteTargetRole !== null}
        onOpenChange={(open) => {
          if (!open) {
            dialogs.closeDeleteRole();
          }
        }}
        role={dialogs.deleteTargetRole}
        deleting={dialogs.deletingRole}
        onDelete={() => void dialogs.handleDeleteRole()}
      />

      <CreateRoleDialog
        open={dialogs.createRoleOpen}
        onOpenChange={(open) => {
          if (open) {
            dialogs.openCreateRole();
          } else {
            dialogs.closeCreateRole();
          }
        }}
        name={dialogs.newRoleName}
        onNameChange={dialogs.handleNewRoleNameChange}
        nameTakenBy={dialogs.newRoleNameTakenBy}
        nameServerError={dialogs.roleNameServerError}
        selectedPermissions={dialogs.newRolePermissions}
        onTogglePermission={dialogs.togglePermission}
        onSetGroupPermissions={dialogs.setGroupPermissions}
        catalogue={catalogue.permissionCatalogue}
        effectivePermissions={catalogue.effectivePermissions}
        catalogueLoading={catalogue.catalogueLoading}
        catalogueError={catalogue.catalogueError}
        onRetryCatalogue={dialogs.retryCatalogue}
        administratorPresetActive={dialogs.administratorPresetActive}
        onToggleAdministratorPreset={dialogs.toggleAdministratorPreset}
        creating={dialogs.creatingRole}
        onSubmit={(e) => void dialogs.handleCreateRole(e)}
      />
    </>
  );
}