import type { AuditEntry } from "./log";

/** One rendered audit line: display sentence plus hover-revealed IDs. */
export type RenderedLogEntry = {
  /** Sentence shown in the browser, e.g. "Alice created Account". */
  text: string;
  /** Full UUIDs behind the sentence, exposed only via title (hover). */
  ids: string[];
  created_at: string;
  is_agentic: boolean;
};

/** Name maps for one page: user id -> profile name. */
export type UserNameResolver = (userId: string) => string | null;
/** Entity id -> display name. */
export type EntityNameResolver = (entityId: string) => string | null;
/** Role id -> role name. */
export type RoleNameResolver = (roleId: string) => string | null;

/** Short-id fallback label: "Deleted user (ab12cd34)". */
function fallbackLabel(kind: string, id: string): string {
  return `${kind} (${id.slice(0, 8)})`;
}

/** Resolve a user with a deleted fallback; the raw id always goes to ids. */
function resolveUser(
  id: string,
  kind: string,
  resolve: UserNameResolver,
  ids: string[],
): string {
  ids.push(id);
  const name = resolve(id);
  return name ? name : fallbackLabel(kind, id);
}

/** Resolve an entity-like subject with a deleted fallback; id always goes to ids. */
function resolveEntityLike(
  id: string,
  kind: string,
  resolve: EntityNameResolver,
  ids: string[],
): string {
  ids.push(id);
  const name = resolve(id);
  return name ? name : fallbackLabel(kind, id);
}

/**
 * Render one audit entry into a display sentence. `ids` carries every
 * subject UUID (resolved or fallback) for hover inspection; record UUIDs are
 * omitted because records render as "a record".
 */
export function renderEntry(
  entry: AuditEntry,
  user: UserNameResolver,
  entity: EntityNameResolver,
  role: RoleNameResolver,
): RenderedLogEntry {
  // resolveUser/resolveEntityLike push every subject id (the actor first).
  const ids: string[] = [];
  const actor = resolveUser(entry.actor_id, "Deleted user", user, ids);
  const targets = entry.target_user_ids.map((id) =>
    resolveUser(id, "Deleted user", user, ids),
  );
  const entities = entry.entity_ids.map((id) =>
    resolveEntityLike(id, "Deleted entity", entity, ids),
  );
  const fields = entry.field_ids.map((id) =>
    resolveEntityLike(id, "Deleted field", entity, ids),
  );
  const roles = entry.role_ids.map((id) =>
    resolveEntityLike(id, "Deleted role", role, ids),
  );
  const records = entry.record_ids.map(() => "a record");
  const agentSuffix = entry.is_agentic ? " via an agent" : "";

  return {
    text: sentence(entry.event_type, actor, targets, entities, fields, roles, records) + agentSuffix,
    ids,
    created_at: entry.created_at,
    is_agentic: entry.is_agentic,
  };
}

/** Build the sentence for one event type from resolved subject labels. */
function sentence(
  eventType: string,
  actor: string,
  targets: string[],
  entities: string[],
  fields: string[],
  roles: string[],
  records: string[],
): string {
  switch (eventType) {
    case "create-organization":
      return `${actor} created the organization`;
    case "create-entity":
      return `${actor} created ${entities[0] ?? "an entity"}`;
    case "update-entity":
      return `${actor} updated ${entities[0] ?? "an entity"}`;
    case "delete-entity":
      return `${actor} deleted ${entities[0] ?? "an entity"}`;
    case "create-field":
      return `${actor} created ${fields[0] ?? "a field"} on ${entities[0] ?? "an entity"}`;
    case "update-field":
      return `${actor} updated ${fields[0] ?? "a field"} on ${entities[0] ?? "an entity"}`;
    case "delete-field":
      return `${actor} deleted ${fields[0] ?? "a field"} from ${entities[0] ?? "an entity"}`;
    case "create-record":
      return `${actor} created ${records[0] ?? "a record"} for ${entities[0] ?? "an entity"}`;
    case "update-record":
      return `${actor} updated ${records[0] ?? "a record"} for ${entities[0] ?? "an entity"}`;
    case "delete-record":
      return `${actor} deleted ${records[0] ?? "a record"} from ${entities[0] ?? "an entity"}`;
    case "create-role":
      return `${actor} created ${roles[0] ?? "a role"}`;
    case "update-role":
      return `${actor} updated ${roles[0] ?? "a role"}`;
    case "delete-role":
      return `${actor} deleted ${roles[0] ?? "a role"}`;
    case "reorder-roles":
      return `${actor} reordered roles`;
    case "assign-roles":
      return `${actor} assigned ${roles.join(", ") || "roles"} to ${targets.join(", ") || "a member"}`;
    case "remove-roles":
      return `${actor} removed ${roles.join(", ") || "roles"} from ${targets.join(", ") || "a member"}`;
    case "remove-member":
      return `${actor} kicked ${targets[0] ?? "a member"}`;
    default:
      return `${actor} performed ${eventType}`;
  }
}
