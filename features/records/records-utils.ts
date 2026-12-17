import {
  NO_VALUE_OPS,
  OPERATOR_LABELS,
  type CrmRecord,
  type EntityField,
  type FilterableField,
  type FilterDraft,
  type RecordFilterPayload,
} from "./records-types";

export function operatorLabel(op: string): string {
  return OPERATOR_LABELS[op] ?? op;
}

export function fieldLabel(field: { display_name?: string; name: string }): string {
  return field.display_name || field.name;
}

export function operatorsFor(field: FilterableField | undefined): string[] {
  return field && field.operators.length > 0 ? field.operators : ["eq"];
}

/** Filter/sort options in entity-field order; system fields sort last. */
export function orderFilterFields(
  fields: FilterableField[],
  entityFields: EntityField[],
): FilterableField[] {
  const entityOrder = new Map(entityFields.map((field, index) => [field.name, index]));
  return [...fields].sort((a, b) => {
    const aIndex = entityOrder.get(a.name);
    const bIndex = entityOrder.get(b.name);
    if (aIndex !== undefined && bIndex !== undefined) {
      return aIndex - bIndex;
    }
    if (aIndex !== undefined) {
      return -1;
    }
    if (bIndex !== undefined) {
      return 1;
    }
    return fieldLabel(a).localeCompare(fieldLabel(b));
  });
}

function convertScalar(
  field: FilterableField,
  raw: string,
): { value?: unknown; error?: string } {
  const label = fieldLabel(field);
  const text = raw.trim();
  if (!text) {
    return { error: `Enter a value for "${label}"` };
  }
  if (field.field_type === "number") {
    const parsed = Number(text);
    if (!Number.isFinite(parsed)) {
      return { error: `"${label}" must be a number` };
    }
    return { value: parsed };
  }
  if (field.field_type === "boolean") {
    if (text === "true") {
      return { value: true };
    }
    if (text === "false") {
      return { value: false };
    }
    return { error: `Choose true or false for "${label}"` };
  }
  return { value: text };
}

/** Validates a draft filter and converts it to the API payload shape. */
export function buildFilterPayload(
  draft: FilterDraft,
  field: FilterableField,
): { filter?: RecordFilterPayload; error?: string } {
  const label = fieldLabel(field);
  const op = draft.op;

  if (NO_VALUE_OPS.has(op)) {
    return { filter: { field: draft.field, op } };
  }

  const text = draft.value.trim();
  if (!text) {
    return { error: `Enter a value for "${label}"` };
  }

  if (op === "in") {
    const parts = text
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (parts.length === 0) {
      return { error: `Enter at least one value for "${label}"` };
    }
    const values: unknown[] = [];
    for (const part of parts) {
      const converted = convertScalar(field, part);
      if (converted.error) {
        return { error: converted.error };
      }
      values.push(converted.value);
    }
    return { filter: { field: draft.field, op, value: values } };
  }

  const converted = convertScalar(field, text);
  if (converted.error) {
    return { error: converted.error };
  }

  if (op === "ilike") {
    const pattern = text.includes("%") ? text : `%${text}%`;
    return { filter: { field: draft.field, op, value: pattern } };
  }

  return { filter: { field: draft.field, op, value: converted.value } };
}

export function formatDateTime(value: string): string {
  if (!value) {
    return "—";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString();
}

export function formatValue(value: unknown, fieldType: string): string {
  if (value === null || value === undefined || value === "") {
    return "—";
  }
  if (typeof value === "boolean") {
    return value ? "Yes" : "No";
  }
  if (Array.isArray(value)) {
    return value.map((entry) => String(entry)).join(", ");
  }
  if (typeof value === "object") {
    return JSON.stringify(value);
  }
  if (fieldType === "datetime") {
    return formatDateTime(String(value));
  }
  return String(value);
}

/** Short human-readable identity for a record (its first filled field). */
export function recordLabel(
  record: CrmRecord,
  fields: EntityField[],
): string {
  for (const field of [...fields].sort((a, b) => a.sort_order - b.sort_order)) {
    const value = record.data?.[field.name];
    if (value !== null && value !== undefined && value !== "") {
      const text = String(value);
      return text.length > 60 ? `${text.slice(0, 57)}…` : text;
    }
  }
  return "this record";
}