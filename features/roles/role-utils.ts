import type { Role } from "@/features/organization/org-types";

/**
 * Case-insensitive duplicate check against existing role names (the
 * membership service enforces uniqueness on lower(name)). Optionally
 * excludes one role by id, for edit flows.
 */
export function roleNameTakenBy(
  roles: Role[],
  name: string,
  excludeRoleId?: string,
): string | null {
  const trimmed = name.trim().toLowerCase();
  if (!trimmed) {
    return null;
  }
  return (
    roles.find(
      (role) =>
        role.role_id !== excludeRoleId &&
        role.name.trim().toLowerCase() === trimmed,
    )?.name ?? null
  );
}