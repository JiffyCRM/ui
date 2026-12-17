export interface FormField {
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
}

export interface FormEntity {
  id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  fields: FormField[];
}

/** One field row as edited in the entity form. */
export interface FieldRow {
  key: string;
  /** Server id; undefined for fields added in this form. */
  id?: string;
  name: string;
  displayName: string;
  description: string;
  fieldType: string;
  enumOptionsText: string;
  isRequired: boolean;
  /** No UI control for now: uniqueness on dynamic JSONB fields is expensive
   *  to enforce well. The value is carried through from the loaded field (or
   *  false for new ones) so saving an edit never flips an existing flag. */
  isUnique: boolean;
  isSensitive: boolean;
  /** Default fields have their MCP description locked by the service. */
  isDefault: boolean;
}