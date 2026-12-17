export interface RecordField {
  id: string;
  name: string;
  display_name: string;
  description: string;
  field_type: string;
  is_required: boolean;
  is_unique: boolean;
  is_sensitive: boolean;
  enum_options: string[];
  sort_order: number;
}

export interface RecordEntity {
  id: string;
  name: string;
  display_name: string;
  description: string;
  fields: RecordField[];
}

/** A record field's editable value: text or boolean (booleans only). */
export type FormValue = string | boolean;