"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, Check, ChevronLeft } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FieldGroup } from "@/components/ui/field";
import { DEFAULT_COUNTRY_CODE } from "@/lib/countries";
import { parsePhoneNumberFromString, type CountryCode } from "libphonenumber-js";
import { RecordFieldInput } from "./record-field-input";
import type { FormValue, RecordEntity } from "./record-types";
import {
  fieldLabel,
  initialValues,
  initialPhoneCountries,
} from "./record-form-utils";

interface RecordFormProps {
  organizationId: string;
  entity: RecordEntity;
  /** Present in edit mode: the record to pre-fill and update. */
  record?: { id: string; data: Record<string, unknown> };
}

/**
 * Full-page create/edit-record form driven by the entity's field definitions.
 * The record service validates the payload again against the same
 * definitions (required fields, field types, enum options, uniqueness).
 */
export function RecordForm({ organizationId, entity, record }: RecordFormProps) {
  const router = useRouter();
  const backHref = `/organizations/${organizationId}/entities?entity=${entity.name}`;
  const sortedFields = [...entity.fields].sort((a, b) => a.sort_order - b.sort_order);
  const hasRequiredFields = sortedFields.some((field) => field.is_required);
  const [values, setValues] = useState<Record<string, FormValue>>(() =>
    initialValues(entity.fields, record),
  );
  const [phoneCountries, setPhoneCountries] = useState<Record<string, string>>(
    () => initialPhoneCountries(entity.fields, record),
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function setValue(name: string, value: FormValue) {
    setValues((current) => ({ ...current, [name]: value }));
    setFieldErrors((current) => {
      if (!current[name]) {
        return current;
      }
      const next = { ...current };
      delete next[name];
      return next;
    });
  }

  function validate(): { data: Record<string, unknown>; errors: Record<string, string> } {
    const data: Record<string, unknown> = {};
    const errors: Record<string, string> = {};
    for (const field of sortedFields) {
      const label = fieldLabel(field);
      const raw = values[field.name];

      if (field.field_type === "boolean") {
        data[field.name] = Boolean(raw);
        continue;
      }

      const text = typeof raw === "string" ? raw.trim() : "";
      if (!text) {
        if (field.is_required) {
          errors[field.name] = `${label} is required`;
        }
        continue;
      }

      if (field.field_type === "number") {
        const parsed = Number(text);
        if (!Number.isFinite(parsed)) {
          errors[field.name] = `${label} must be a number`;
          continue;
        }
        data[field.name] = parsed;
      } else if (field.field_type === "enum" && !field.enum_options.includes(text)) {
        errors[field.name] = `${label} must be one of the allowed options`;
      } else if (field.field_type === "phone") {
        // Parse against the selected country (an explicit +prefix in the
        // input wins) and store the canonical E.164 form.
        const country = phoneCountries[field.name] ?? DEFAULT_COUNTRY_CODE;
        const parsed = parsePhoneNumberFromString(text, country as CountryCode);
        if (!parsed || !parsed.isValid()) {
          errors[field.name] = `${label} must be a valid phone number`;
        } else {
          data[field.name] = parsed.number;
        }
      } else {
        data[field.name] = text;
      }
    }
    return { data, errors };
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) {
      return;
    }
    setError(null);

    const { data, errors } = validate();
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      const firstInvalid = sortedFields.find((field) => errors[field.name]);
      if (firstInvalid) {
        document
          .getElementById(`record-${entity.name}-${firstInvalid.name}`)
          ?.focus();
      }
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch(
        record
          ? `/api/organizations/${organizationId}/entities/${entity.id}/records/${record.id}`
          : `/api/organizations/${organizationId}/entities/${entity.id}/records`,
        {
          method: record ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ data }),
        },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        if (response.status === 403) {
          throw new Error(
            record
              ? "You don't have permission to update records in this organization."
              : "You don't have permission to create records in this organization.",
          );
        }
        throw new Error(
          body?.details ||
            body?.error ||
            (record ? "Failed to save record" : "Failed to create record"),
        );
      }

      router.push(backHref);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : record
            ? "Failed to save record"
            : "Failed to create record",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="mx-auto w-full max-w-3xl p-4 sm:p-6"
    >
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={backHref} className="-ml-2" />}
        >
          <ChevronLeft className="size-4" />
          Back to {entity.display_name}
        </Button>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          {record ? "Edit record" : "New record"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {record
            ? `Update this ${entity.display_name} record.`
            : `Add a new ${entity.display_name} record.`}
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle />
          <AlertTitle>
            {record ? "Couldn't save record" : "Couldn't create record"}
          </AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardContent className="space-y-6 py-6">
          {sortedFields.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              This entity has no fields yet, so the record will have no values.
            </p>
          ) : (
            <>
              {hasRequiredFields && (
                <p className="text-sm text-muted-foreground">
                  Fields marked with <span className="text-primary">*</span> are
                  required.
                </p>
              )}
              <FieldGroup className="grid gap-x-4 gap-y-5 sm:grid-cols-2">
                {sortedFields.map((field) => (
                  <RecordFieldInput
                    key={field.id}
                    field={field}
                    inputId={`record-${entity.name}-${field.name}`}
                    value={values[field.name]}
                    error={fieldErrors[field.name]}
                    disabled={submitting}
                    phoneCountry={
                      phoneCountries[field.name] ?? DEFAULT_COUNTRY_CODE
                    }
                    onValueChange={(value) => setValue(field.name, value)}
                    onPhoneCountryChange={(country) =>
                      setPhoneCountries((current) => ({
                        ...current,
                        [field.name]: country,
                      }))
                    }
                  />
                ))}
              </FieldGroup>
            </>
          )}
        </CardContent>
      </Card>

      <div className="sticky bottom-0 z-10 mt-6 flex justify-end gap-2 border-t bg-background py-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(backHref)}
          disabled={submitting}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={submitting}>
          <Check className="size-4" />
          {submitting
            ? record
              ? "Saving..."
              : "Creating..."
            : record
              ? "Save changes"
              : "Create record"}
        </Button>
      </div>
    </form>
  );
}