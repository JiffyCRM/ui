"use client";

import { useEffect, useState } from "react";

/** One selectable option: the filter value plus its display label. */
export type FilterOption = { id: string; label: string };

export type LogFilterOptions = {
  persons: FilterOption[];
  entities: FilterOption[];
  fields: FilterOption[];
  roles: FilterOption[];
  loading: boolean;
};

type MemberRow = { internal_id: string; name: string | null };
type RoleRow = { role_id: string; name: string };
type FieldRow = { id: string; name: string; display_name: string };
type EntityRow = { id: string; name: string; display_name: string; fields?: FieldRow[] };

/**
 * Loads the dropdown options for the Logs page subject filters: members
 * (for the involves-user filter), roles, entities, and all fields across
 * entities. Best-effort — a failed source leaves its list empty.
 */
export function useLogFilterOptions(organizationId: string): LogFilterOptions {
  const [persons, setPersons] = useState<FilterOption[]>([]);
  const [entities, setEntities] = useState<FilterOption[]>([]);
  const [fields, setFields] = useState<FilterOption[]>([]);
  const [roles, setRoles] = useState<FilterOption[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      const [membersRes, rolesRes, entitiesRes] = await Promise.all([
        fetch(`/api/organizations/${organizationId}/members`).catch(() => null),
        fetch(`/api/organizations/${organizationId}/roles`).catch(() => null),
        fetch(`/api/organizations/${organizationId}/entities`).catch(() => null),
      ]);

      if (membersRes?.ok) {
        const data = (await membersRes.json()) as { members?: MemberRow[] };
        const options = (data.members ?? []).map((member) => ({
          id: member.internal_id,
          label: member.name || "Unknown user",
        }));
        if (!cancelled) {
          setPersons(options);
        }
      }

      if (rolesRes?.ok) {
        const data = (await rolesRes.json()) as { roles?: RoleRow[] };
        const options = (data.roles ?? []).map((role) => ({ id: role.role_id, label: role.name }));
        if (!cancelled) {
          setRoles(options);
        }
      }

      if (entitiesRes?.ok) {
        const data = (await entitiesRes.json()) as { entities?: EntityRow[] };
        const list = data.entities ?? [];
        const entityOptions = list.map((entity) => ({
          id: entity.id,
          label: entity.display_name || entity.name,
        }));
        const fieldOptions = list.flatMap((entity) =>
          (entity.fields ?? []).map((field) => ({
            id: field.id,
            label: field.display_name || field.name,
          })),
        );
        if (!cancelled) {
          setEntities(entityOptions);
          setFields(fieldOptions);
        }
      }

      if (!cancelled) {
        setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  return { persons, entities, fields, roles, loading };
}
