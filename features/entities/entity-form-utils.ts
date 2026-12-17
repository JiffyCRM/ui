import type { FieldRow, FormEntity } from "./entity-types";

export function parseEnumOptions(text: string): string[] {
  return text
    .split(",")
    .map((option) => option.trim())
    .filter(Boolean);
}

/** Seeds the form's field rows from a loaded entity. */
export function rowsFromEntity(entity: FormEntity): FieldRow[] {
  return entity.fields.map((field) => ({
    key: crypto.randomUUID(),
    id: field.id,
    name: field.name,
    displayName: field.display_name,
    description: field.description,
    fieldType: field.field_type,
    enumOptionsText: field.enum_options.join(", "),
    isRequired: field.is_required,
    isUnique: field.is_unique,
    isSensitive: field.is_sensitive,
    isDefault: field.is_default,
  }));
}