/**
 * Pure reorder logic for drag-and-drop role hierarchy editing.
 *
 * Roles are displayed highest-first. Only a contiguous segment of roles is
 * movable (below the caller's highest role, excluding @everyone); drops
 * are clamped to that segment so a dragged role can never swap places with
 * a fixed role at either end.
 */

export type DropPlacement = "before" | "after";

/**
 * Return a new array with `draggedId` moved next to `targetId`, or null
 * when the drop is invalid (unknown/fixed target, or dropping a role onto
 * itself). The dragged role must itself be movable.
 */
export function moveRoleTo<T extends { role_id: string }>(
  roles: T[],
  draggedId: string,
  targetId: string,
  placement: DropPlacement,
  isMovable: (role: T) => boolean,
): T[] | null {
  if (draggedId === targetId) {
    return null;
  }
  const draggedIndex = roles.findIndex((role) => role.role_id === draggedId);
  const targetIndex = roles.findIndex((role) => role.role_id === targetId);
  if (draggedIndex === -1 || targetIndex === -1) {
    return null;
  }
  if (!isMovable(roles[draggedIndex]) || !isMovable(roles[targetIndex])) {
    return null;
  }

  const withoutDragged = roles.filter((role) => role.role_id !== draggedId);
  const movableIndices = withoutDragged
    .map((role, index) => (isMovable(role) ? index : -1))
    .filter((index) => index >= 0);
  if (movableIndices.length === 0) {
    return null;
  }

  // Insertion point in the array-without-dragged, clamped to the movable
  // segment (first movable index .. one past the last movable index).
  let insertAt = placement === "before" ? targetIndex : targetIndex + 1;
  if (draggedIndex < insertAt) {
    insertAt -= 1;
  }
  const min = movableIndices[0];
  const max = movableIndices[movableIndices.length - 1] + 1;
  insertAt = Math.min(Math.max(insertAt, min), max);

  const next = [...withoutDragged];
  next.splice(insertAt, 0, roles[draggedIndex]);
  return next;
}
