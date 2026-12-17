export interface EntityField {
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

export interface RecordEntity {
  id: string;
  name: string;
  display_name: string;
  fields: EntityField[];
}

export interface FilterableField {
  name: string;
  display_name: string;
  field_type: string;
  operators: string[];
  enum_options: string[];
  is_sensitive: boolean;
}

export interface CrmRecord {
  id: string;
  data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export type RecordFilterPayload = {
  field: string;
  op: string;
  value?: unknown;
};

export type FilterDraft = {
  id: string;
  field: string;
  op: string;
  value: string;
};

export interface SortCriterion {
  id: string;
  field: string;
  direction: "asc" | "desc";
}

export const PAGE_SIZE = 25;

export const NO_VALUE_OPS = new Set(["is_null", "is_not_null"]);

export const OPERATOR_LABELS: Record<string, string> = {
  eq: "equals",
  neq: "does not equal",
  gt: "greater than",
  gte: "at least",
  lt: "less than",
  lte: "at most",
  ilike: "contains",
  like: "matches pattern",
  in: "is one of",
  is_null: "is empty",
  is_not_null: "is not empty",
};