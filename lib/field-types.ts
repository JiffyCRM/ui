/**
 * Field type metadata for entity definitions. Kept free of server-only
 * imports so both the API routes (via lib/entity.ts) and the client-side
 * entity dialogs can share one source of truth.
 */

export interface FieldTypeOption {
  value: string;
  label: string;
}

export const FIELD_TYPES: FieldTypeOption[] = [
  { value: "text", label: "Text" },
  { value: "number", label: "Number" },
  { value: "boolean", label: "Boolean" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date & time" },
  { value: "email", label: "Email" },
  { value: "phone", label: "Phone" },
  { value: "url", label: "URL" },
  { value: "enum", label: "Enum" },
  { value: "reference", label: "Reference" },
];

/**
 * Names reserved by the field-type system. Entity and field names may not
 * collide with them (the entity JSON payload keys on these labels).
 */
export const FIELD_TYPE_NAMES = new Set(FIELD_TYPES.map((type) => type.value));