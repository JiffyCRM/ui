/**
 * Grouping helpers for the permission catalogue.
 *
 * The catalogue comes from the membership service (ListPermissions) and
 * grows whenever a new permission is seeded there, so grouping is derived
 * from the permission code itself instead of a UI-side list: the group is
 * the first two dot segments (`org.members`, `entity.field`) or just the
 * first segment for two-segment codes (`record.create` -> `record`).
 * Prefixes listed in COLLAPSED_GROUPS collapse to a single category
 * (`email.mailbox.*`, `email.message.*`, … all belong to `Email`).
 * Unknown future groups fall back to a humanised label, so new
 * permissions appear correctly with no UI change.
 */

export interface PermissionCatalogueEntry {
  code: string;
  description: string;
}

export interface PermissionGroup {
  key: string;
  label: string;
  permissions: PermissionCatalogueEntry[];
}

/**
 * First-segment prefixes that form a single category instead of splitting
 * by sub-resource, mapped to their category label. Every `email.*`
 * permission (mailbox, message, tag, association, sensitivity, …) is one
 * "Email" category.
 */
const COLLAPSED_GROUPS: Record<string, string> = {
  email: "Email",
};

const GROUP_LABEL_OVERRIDES: Record<string, string> = {
  "org.organization": "Organization",
  "org.members": "Members",
  "org.roles": "Roles",
  "org.invitations": "Invitations",
  "org.llm_keys": "LLM Keys",
  "org.agents": "Agents",
  "entity.definition": "Entity Definitions",
  "entity.field": "Entity Fields",
  record: "Records",
};

function humaniseSegment(segment: string): string {
  return segment
    .split("_")
    .filter(Boolean)
    .map((word) => {
      if (word.toLowerCase() === "llm") {
        return "LLM";
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

/** Group key for a permission code, e.g. `org.members.read` -> `org.members`. */
export function permissionGroupKey(code: string): string {
  const parts = code.split(".").filter(Boolean);
  const first = parts[0] ?? code;
  if (first in COLLAPSED_GROUPS) {
    return first;
  }
  if (parts.length >= 3) {
    return `${parts[0]}.${parts[1]}`;
  }
  return first;
}

/** Human-readable group heading for a group key, with a generic fallback. */
export function permissionGroupLabel(key: string): string {
  const collapsed = COLLAPSED_GROUPS[key];
  if (collapsed) {
    return collapsed;
  }
  const override = GROUP_LABEL_OVERRIDES[key];
  if (override) {
    return override;
  }
  return key.split(".").map(humaniseSegment).join(" ");
}

const ACTION_LABELS: Record<string, string> = {
  read: "Read",
  create: "Create",
  update: "Update",
  delete: "Delete",
  manage: "Manage",
  send: "Send",
  execute: "Execute",
  assign: "Assign",
};

/** Resource phrases that generic pluralisation would mangle. */
const RESOURCE_LABEL_OVERRIDES: Record<string, string> = {
  "email.sensitive": "sensitive email",
  "email.sensitivity": "email sensitivity",
  "org.organization": "organization",
  "org.llm_keys": "LLM keys",
};

function pluralise(word: string): string {
  if (word.endsWith("s")) {
    return word;
  }
  if (/(x|ch|sh)$/.test(word)) {
    return `${word}es`;
  }
  if (/[^aeiou]y$/.test(word)) {
    return `${word.slice(0, -1)}ies`;
  }
  return `${word}s`;
}

function pluralisePhrase(phrase: string): string {
  const words = phrase.split(" ");
  const last = words[words.length - 1];
  words[words.length - 1] = pluralise(last);
  return words.join(" ");
}

/**
 * Short action name for a permission, derived from its code so it reads at
 * a glance: `email.tag.manage` -> "Manage email tags",
 * `record.read` -> "Read records", `org.members.read` -> "Read members".
 * The catalogue description remains the fuller explanation shown beneath it.
 */
export function permissionShortLabel(entry: PermissionCatalogueEntry): string {
  const parts = entry.code.split(".").filter(Boolean);
  if (parts.length < 2) {
    return entry.code;
  }
  const action =
    ACTION_LABELS[parts[parts.length - 1].toLowerCase()] ??
    humaniseSegment(parts[parts.length - 1]);

  if (parts.length === 2) {
    return `${action} ${pluralisePhrase(humaniseSegment(parts[0]).toLowerCase())}`;
  }

  const override = RESOURCE_LABEL_OVERRIDES[`${parts[0]}.${parts[1]}`];
  if (override) {
    return `${action} ${override}`;
  }

  const resource = pluralisePhrase(
    parts
      .slice(1, -1)
      .map((part) => humaniseSegment(part).toLowerCase())
      .join(" "),
  );
  const object = parts[0] === "org" ? resource : `${parts[0]} ${resource}`;
  return `${action} ${object}`;
}

/**
 * Display label for a single permission: the catalogue description when the
 * service provides one, otherwise the humanised action segment
 * (`record.create` -> `Create`).
 */
export function permissionDisplayLabel(entry: PermissionCatalogueEntry): string {
  const description = entry.description.trim();
  if (description) {
    return description;
  }
  const parts = entry.code.split(".").filter(Boolean);
  return humaniseSegment(parts[parts.length - 1] ?? entry.code);
}

/**
 * Group catalogue entries in first-seen order (the service returns them
 * sorted by code, so groups arrive alphabetically with contiguous members).
 */
export function groupPermissions(
  entries: PermissionCatalogueEntry[],
): PermissionGroup[] {
  const groups = new Map<string, PermissionGroup>();
  for (const entry of entries) {
    const key = permissionGroupKey(entry.code);
    let group = groups.get(key);
    if (!group) {
      group = { key, label: permissionGroupLabel(key), permissions: [] };
      groups.set(key, group);
    }
    group.permissions.push(entry);
  }
  return [...groups.values()];
}

/**
 * Filter groups by a search query matched against group label, permission
 * code, and description. A query matching the group label keeps the whole
 * group; otherwise only matching permissions are kept. Empty groups drop out.
 */
export function filterPermissionGroups(
  groups: PermissionGroup[],
  query: string,
): PermissionGroup[] {
  const needle = query.trim().toLowerCase();
  if (!needle) {
    return groups;
  }
  const result: PermissionGroup[] = [];
  for (const group of groups) {
    if (group.label.toLowerCase().includes(needle)) {
      result.push(group);
      continue;
    }
    const permissions = group.permissions.filter(
      (entry) =>
        entry.code.toLowerCase().includes(needle) ||
        entry.description.toLowerCase().includes(needle),
    );
    if (permissions.length > 0) {
      result.push({ ...group, permissions });
    }
  }
  return result;
}
