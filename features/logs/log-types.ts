/**
 * Client-side types for the read-only audit log page. Rendered text and the
 * hover-only id list come from the logs BFF route; the page never sees raw
 * actor/target UUIDs beyond what it needs for hover.
 */

export type RenderedLogEntry = {
  text: string;
  ids: string[];
  created_at: string;
  is_agentic: boolean;
};

export type LogsResponse = {
  entries: RenderedLogEntry[];
  totalCount: number;
  canReadLogs: boolean;
};

/** Filter options: the event catalogue the log service accepts. */
export const EVENT_TYPE_OPTIONS: { value: string; label: string }[] = [
  { value: "", label: "All events" },
  { value: "create-organization", label: "Create organization" },
  { value: "create-entity", label: "Create entity" },
  { value: "update-entity", label: "Update entity" },
  { value: "delete-entity", label: "Delete entity" },
  { value: "create-field", label: "Create field" },
  { value: "update-field", label: "Update field" },
  { value: "delete-field", label: "Delete field" },
  { value: "create-record", label: "Create record" },
  { value: "update-record", label: "Update record" },
  { value: "delete-record", label: "Delete record" },
  { value: "create-role", label: "Create role" },
  { value: "update-role", label: "Update role" },
  { value: "delete-role", label: "Delete role" },
  { value: "reorder-roles", label: "Reorder roles" },
  { value: "assign-roles", label: "Assign roles" },
  { value: "remove-roles", label: "Remove roles" },
  { value: "remove-member", label: "Remove member" },
];

export const LOG_PAGE_SIZE = 20;

/** Sort direction for the logs listing. */
export type LogSort = "desc" | "asc";

/** Agentic filter state: empty = all, "true"/"false" restrict. */
export type AgenticFilter = "" | "true" | "false";

/** All Logs page filters. Empty strings mean "no filter" for that control. */
export type LogFilters = {
  eventType: string;
  from: string;
  to: string;
  sort: LogSort;
  involvesUser: string;
  entity: string;
  role: string;
  field: string;
  agentic: AgenticFilter;
};

/** One filter entry in the log-service ListLogs request payload. */
export type LogFilterPayload = { field: string; op: string; value?: unknown };

/**
 * Builds the log-service filter payload from the page filters. Event type and
 * subject selectors use eq; the date range uses created_at gte/lte (UTC day
 * bounds); the person filter uses involves_user (actor OR target).
 */
export function buildLogFilters(filters: LogFilters): LogFilterPayload[] {
  const payload: LogFilterPayload[] = [];
  if (filters.eventType) {
    payload.push({ field: "event_type", op: "eq", value: filters.eventType });
  }
  if (filters.from) {
    payload.push({ field: "created_at", op: "gte", value: `${filters.from}T00:00:00Z` });
  }
  if (filters.to) {
    payload.push({ field: "created_at", op: "lte", value: `${filters.to}T23:59:59Z` });
  }
  if (filters.involvesUser) {
    payload.push({ field: "involves_user", op: "eq", value: filters.involvesUser });
  }
  if (filters.entity) {
    payload.push({ field: "entity", op: "eq", value: filters.entity });
  }
  if (filters.role) {
    payload.push({ field: "role", op: "eq", value: filters.role });
  }
  if (filters.field) {
    payload.push({ field: "field", op: "eq", value: filters.field });
  }
  if (filters.agentic === "true") {
    payload.push({ field: "is_agentic", op: "eq", value: true });
  } else if (filters.agentic === "false") {
    payload.push({ field: "is_agentic", op: "eq", value: false });
  }
  return payload;
}
