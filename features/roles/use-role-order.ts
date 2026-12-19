import { useState } from "react";

import { moveRoleTo, type DropPlacement } from "@/lib/role-order";
import type { Role } from "@/features/organization/org-types";

interface UseRoleOrderArgs {
  organizationId: string;
  /** Server-ordered roles; the source of truth after saves/refreshes. */
  roles: Role[];
  isRoleMovable: (role: Role) => boolean;
  /** Applies the reordered list returned by the service. */
  onSaved: (roles: Role[]) => void;
  onError: (message: string) => void;
}

/**
 * Drag-and-drop role reordering state: the unsaved draft order, drag
 * targets, and the save/discard actions. The service assigns positions by
 * list order (first ID -> position 1, the top), so the reorder list is sent
 * in display order: top-first (highest rank first).
 */
export function useRoleOrder({
  organizationId,
  roles,
  isRoleMovable,
  onSaved,
  onError,
}: UseRoleOrderArgs) {
  const [draftRoles, setDraftRoles] = useState<Role[] | null>(null);
  const [savingRoleOrder, setSavingRoleOrder] = useState(false);
  const [draggedRoleId, setDraggedRoleId] = useState<string | null>(null);
  const [dropTarget, setDropTarget] = useState<{ roleId: string; placement: DropPlacement } | null>(null);

  // Displayed ascending by position: Owner (0) at the top, @everyone
  // (1000000) at the bottom. `draftRoles` stores this displayed order
  // while reordering.
  const serverDisplayRoles = [...roles];
  const displayedRoles = draftRoles ?? serverDisplayRoles;
  const roleOrderDirty =
    draftRoles !== null &&
    draftRoles.some((role, index) => role.role_id !== serverDisplayRoles[index]?.role_id);
  const movableRolesInOrder = displayedRoles.filter(isRoleMovable);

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
    // The service assigns positions by list order (first ID -> position 1,
    // the top), so send the display order (top-first) unchanged.
    const roleIds = movableRolesInOrder.map((role) => role.role_id);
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
      setDraftRoles(null);
      onSaved(data.roles || []);
    } catch (err) {
      onError(err instanceof Error ? err.message : "Failed to save role order");
    } finally {
      setSavingRoleOrder(false);
    }
  };

  const handleDiscardRoleOrder = () => {
    setDraftRoles(null);
    clearDragState();
  };

  /** Applies a role-list updater to the unsaved draft as well, so edits and
   *  deletes never leave a stale copy in the reorder draft. */
  const applyToDraft = (updater: (current: Role[]) => Role[]) => {
    setDraftRoles((current) => (current ? updater(current) : current));
  };

  return {
    serverDisplayRoles,
    displayedRoles,
    roleOrderDirty,
    movableRolesInOrder,
    savingRoleOrder,
    draggedRoleId,
    dropTarget,
    moveRole,
    handleRoleDragStart,
    handleRoleDragOver,
    handleRoleDragLeave,
    handleRoleDrop,
    handleSaveRoleOrder,
    handleDiscardRoleOrder,
    clearDragState,
    applyToDraft,
  };
}