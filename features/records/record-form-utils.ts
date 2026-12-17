import { DEFAULT_COUNTRY_CODE } from "@/lib/countries";
import { parsePhoneNumberFromString } from "libphonenumber-js";
import type { FormValue, RecordField } from "./record-types";

export function fieldLabel(field: RecordField): string {
  return field.display_name || field.name;
}

export function toFormValue(value: unknown): FormValue {
  if (typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    return String(value);
  }
  if (typeof value === "boolean") {
    return value;
  }
  if (value === null || value === undefined) {
    return "";
  }
  return JSON.stringify(value);
}

/**
 * Pre-fill the form from a stored record. Stored phone numbers are E.164;
 * show the national part so the country selector reads naturally.
 */
export function initialValues(
  fields: RecordField[],
  record?: { data: Record<string, unknown> },
): Record<string, FormValue> {
  const values: Record<string, FormValue> = {};
  for (const field of fields) {
    const raw = record?.data?.[field.name];
    if (
      field.field_type === "phone" &&
      typeof raw === "string" &&
      raw.startsWith("+")
    ) {
      const parsed = parsePhoneNumberFromString(raw);
      if (parsed?.country && parsed.isValid()) {
        values[field.name] = String(parsed.nationalNumber);
        continue;
      }
    }
    if (record && raw !== undefined && raw !== null) {
      values[field.name] = toFormValue(raw);
    } else {
      values[field.name] = field.field_type === "boolean" ? false : "";
    }
  }
  return values;
}

/** Country selector per phone field, derived from stored E.164 values. */
export function initialPhoneCountries(
  fields: RecordField[],
  record?: { data: Record<string, unknown> },
): Record<string, string> {
  const result: Record<string, string> = {};
  for (const field of fields) {
    if (field.field_type !== "phone") {
      continue;
    }
    let country = DEFAULT_COUNTRY_CODE;
    const raw = record?.data?.[field.name];
    if (typeof raw === "string" && raw.startsWith("+")) {
      const parsed = parsePhoneNumberFromString(raw);
      if (parsed?.country) {
        country = parsed.country;
      }
    }
    result[field.name] = country;
  }
  return result;
}

/**
 * Seeded sensitive fields describe themselves as "… Sensitive by default.";
 * the form shows a Sensitive tag instead, so drop that redundant sentence
 * from the helper text and keep the useful remainder.
 */
export function stripSensitiveSentence(description: string): string {
  return description
    .replace(/\s+sensitive by default\.?\s*$/i, "")
    .replace(/^sensitive by default\.?$/i, "")
    .trim();
}

export function inputType(fieldType: string): string {
  switch (fieldType) {
    case "number":
      return "number";
    case "email":
      return "email";
    case "phone":
      return "tel";
    case "url":
      return "url";
    case "date":
      return "date";
    case "datetime":
      return "datetime-local";
    default:
      return "text";
  }
}

export function placeholderFor(field: RecordField): string | undefined {
  switch (field.field_type) {
    case "email":
      return "name@example.com";
    case "phone":
      return "+1 555 123 4567";
    case "url":
      return "https://example.com";
    case "reference":
      return "Reference ID";
    case "number":
      return "0";
    default:
      return undefined;
  }
}