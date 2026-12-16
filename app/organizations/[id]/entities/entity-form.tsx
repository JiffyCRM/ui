"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronLeft, Info, Plus, Trash2 } from "lucide-react";

import { InfoHint } from "@/components/info-hint";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FIELD_TYPES, FIELD_TYPE_NAMES } from "@/lib/field-types";

interface FormField {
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

interface EntityFormProps {
  organizationId: string;
  /** The entity being edited. Omitted in create mode. */
  entity?: FormEntity | null;
}

interface FieldRow {
  key: string;
  /** Server id; undefined for fields added in this form. */
  id?: string;
  name: string;
  displayName: string;
  description: string;
  fieldType: string;
  enumOptionsText: string;
  isRequired: boolean;
  isUnique: boolean;
  isSensitive: boolean;
  /** Default fields have their MCP description locked by the service. */
  isDefault: boolean;
}

function parseEnumOptions(text: string): string[] {
  return text
    .split(",")
    .map((option) => option.trim())
    .filter(Boolean);
}

function rowsFromEntity(entity: FormEntity): FieldRow[] {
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

/**
 * Dedicated full-page form for creating and editing an entity. Renders in
 * create mode without `entity` (POST) and in edit mode with one (PUT);
 * after a create whose fields partially failed, the form reloads the
 * entity and switches to edit mode so a retry can never duplicate it.
 */
export function EntityForm({ organizationId, entity }: EntityFormProps) {
  const router = useRouter();
  const backHref = `/organizations/${organizationId}?section=entities`;

  const [name, setName] = useState(entity?.name ?? "");
  const [displayName, setDisplayName] = useState(entity?.display_name ?? "");
  const [description, setDescription] = useState(entity?.description ?? "");
  const [fields, setFields] = useState<FieldRow[]>(() =>
    entity ? rowsFromEntity(entity) : [],
  );
  // Set when a create succeeded: the entity now exists server-side, so the
  // form behaves like edit mode from here on.
  const [createdEntity, setCreatedEntity] = useState<FormEntity | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ title: string; description: string } | null>(null);

  const activeEntity = entity ?? createdEntity;
  const isEdit = activeEntity !== null;
  const isDefaultEntity = activeEntity?.is_default ?? false;

  function addField() {
    setFields([
      ...fields,
      {
        key: crypto.randomUUID(),
        name: "",
        displayName: "",
        description: "",
        fieldType: "text",
        enumOptionsText: "",
        isRequired: false,
        isUnique: false,
        isSensitive: false,
        isDefault: false,
      },
    ]);
  }

  function removeField(key: string) {
    setFields(fields.filter((field) => field.key !== key));
  }

  function updateField(key: string, updates: Partial<FieldRow>) {
    setFields(fields.map((field) => (field.key === key ? { ...field, ...updates } : field)));
  }

  function validate(): string | null {
    const trimmedDisplayName = displayName.trim();
    if (!trimmedDisplayName) {
      return "Display name is required";
    }

    if (!isEdit) {
      const trimmedName = name.trim();
      if (!trimmedName) {
        return "Entity name is required";
      }
      if (FIELD_TYPE_NAMES.has(trimmedName.toLowerCase())) {
        return `Entity name "${trimmedName}" conflicts with a reserved field type`;
      }
    }

    // New fields need a complete definition; every enum field needs at
    // least one option.
    const takenNames = new Set(
      fields.filter((field) => field.id).map((field) => field.name.toLowerCase()),
    );
    for (const field of fields) {
      const isNew = !field.id;
      const fieldName = field.name.trim();
      if (isNew) {
        if (!fieldName) {
          return "Every field must have a name";
        }
        if (FIELD_TYPE_NAMES.has(fieldName.toLowerCase())) {
          return `Field name "${fieldName}" conflicts with a reserved field type`;
        }
        if (!field.fieldType) {
          return `Field "${fieldName}" must have a type`;
        }
        if (takenNames.has(fieldName.toLowerCase())) {
          return `Duplicate field name "${fieldName}"`;
        }
        takenNames.add(fieldName.toLowerCase());
      }
      if (
        field.fieldType === "enum" &&
        parseEnumOptions(field.enumOptionsText).length === 0
      ) {
        return `Enum field "${fieldName || field.displayName}" must have at least one option`;
      }
    }
    return null;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      return;
    }

    const target = activeEntity;
    const payload: Record<string, unknown> = {
      displayName: displayName.trim(),
      // Default entities and fields lock their MCP description; omitting
      // it leaves the stored value untouched.
      ...(isDefaultEntity ? {} : { description: description.trim() }),
      fields: fields.map((field) => ({
        ...(field.id ? { id: field.id } : {}),
        name: field.name.trim(),
        displayName: field.displayName.trim() || field.name.trim(),
        ...(field.isDefault ? {} : { description: field.description.trim() }),
        fieldType: field.fieldType,
        enumOptions:
          field.fieldType === "enum" ? parseEnumOptions(field.enumOptionsText) : [],
        isRequired: field.isRequired,
        isUnique: field.isUnique,
        isSensitive: field.isSensitive,
      })),
    };
    if (!isEdit) {
      payload.name = name.trim();
    }

    setSaving(true);
    fetch(
      target
        ? `/api/organizations/${organizationId}/entities/${target.id}`
        : `/api/organizations/${organizationId}/entities`,
      {
        method: target ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      },
    )
      .then(async (response) => {
        if (!response.ok) {
          const body = await response.json().catch(() => ({}));
          if (response.status === 403) {
            throw new Error(
              "You don't have permission to do this. Ask an organization admin for the entity permissions.",
            );
          }
          throw new Error(
            body.error || body.details || (target ? "Failed to update entity" : "Failed to create entity"),
          );
        }
        return response.json();
      })
      .then(async (data) => {
        const fieldErrors: string[] = Array.isArray(data?.fieldErrors) ? data.fieldErrors : [];

        if (!target && fieldErrors.length > 0) {
          // The entity was created but some fields failed. Reload it so the
          // form switches to edit mode with the real field IDs — retrying
          // from here can never create a second entity.
          try {
            const listResponse = await fetch(`/api/organizations/${organizationId}/entities`);
            if (listResponse.ok) {
              const listData = await listResponse.json();
              const created = (listData.entities || []).find(
                (candidate: FormEntity) => candidate.name === name.trim(),
              );
              if (created) {
                setCreatedEntity(created);
                setDisplayName(created.display_name);
                setDescription(created.description);
                setFields(rowsFromEntity(created));
                setNotice({
                  title: "Created with field errors",
                  description: `The entity was created, but these fields failed: ${fieldErrors.join("; ")} Fix them below and save again.`,
                });
                setSaving(false);
                return;
              }
            }
          } catch {
            // Reload failed; fall through to the list (the entity exists).
          }
        }

        if (target && fieldErrors.length > 0) {
          setNotice({
            title: "Saved with field errors",
            description: `The entity was saved, but these fields failed: ${fieldErrors.join("; ")} Fix them below and save again.`,
          });
          setSaving(false);
          return;
        }

        router.push(backHref);
      })
      .catch((err) => {
        setSaving(false);
        setError(err.message || (target ? "Failed to update entity" : "Failed to create entity"));
      });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="mx-auto w-full max-w-5xl p-4 sm:p-6">
      <div className="mb-8">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={backHref} className="-ml-2" />}
        >
          <ChevronLeft className="size-4" />
          Back to entities
        </Button>
        <h1 className="mt-3 text-2xl font-semibold tracking-tight">
          {isEdit ? "Edit entity" : "Create entity"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {isEdit
            ? "Update the entity's details and fields. The entity name and field names/types cannot be changed after creation."
            : "Define a new entity and its fields for this organization."}
        </p>
      </div>

      {error && (
        <Alert variant="destructive" className="mb-6">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t save</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && (
        <Alert className="mb-6">
          <Info />
          <AlertTitle>{notice.title}</AlertTitle>
          <AlertDescription>{notice.description}</AlertDescription>
        </Alert>
      )}

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Entity details</CardTitle>
          <CardDescription>Basic information about this entity.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="entity-name">Name (slug)</FieldLabel>
              <Input
                id="entity-name"
                value={name}
                onChange={(e) =>
                  setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
                placeholder="e.g. invoice"
                disabled={saving || isEdit}
                required
              />
              <FieldDescription>
                {isEdit
                  ? "Entity names cannot be changed after creation."
                  : "Lowercase letters, digits, and underscores. Unique per organization."}
              </FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="entity-display-name">Display name</FieldLabel>
              <Input
                id="entity-display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="e.g. Invoice"
                disabled={saving}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="entity-description">Description</FieldLabel>
              <Textarea
                id="entity-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={saving || isDefaultEntity}
                className="min-h-[80px]"
              />
              <FieldDescription>
                {isDefaultEntity
                  ? "Default entity descriptions are locked by the service."
                  : "What does this entity represent?"}
              </FieldDescription>
            </Field>
          </FieldGroup>
        </CardContent>
      </Card>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">Fields</h2>
            <p className="text-sm text-muted-foreground">
              {fields.length === 0
                ? "No fields yet — add the first one."
                : `${fields.length} field${fields.length === 1 ? "" : "s"} — names and types are immutable after creation.`}
            </p>
          </div>
          <Button type="button" variant="outline" onClick={addField} disabled={saving}>
            <Plus className="size-4" />
            Add field
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          {fields.map((field) => (
            <div key={field.key} className="rounded-xl border bg-card p-4">
              <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
                <Field>
                  <FieldLabel className="text-sm">Field name</FieldLabel>
                  <Input
                    value={field.name}
                    onChange={(e) => updateField(field.key, { name: e.target.value })}
                    placeholder="e.g. invoice_number"
                    disabled={saving || Boolean(field.id)}
                  />
                </Field>
                <Field>
                  <FieldLabel className="text-sm">Type</FieldLabel>
                  <Select
                    value={field.fieldType}
                    onValueChange={(value) => {
                      const next = value ?? "";
                      updateField(field.key, {
                        fieldType: next,
                        enumOptionsText: next === "enum" ? field.enumOptionsText : "",
                      });
                    }}
                    disabled={saving || Boolean(field.id)}
                  >
                    <SelectTrigger
                      className="w-full"
                      aria-label={`Type of ${field.name || field.displayName || "field"}`}
                    >
                      <SelectValue placeholder="Type" />
                    </SelectTrigger>
                    <SelectContent>
                      {FIELD_TYPES.map((type) => (
                        <SelectItem key={type.value} value={type.value}>
                          {type.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Button
                  type="button"
                  variant="destructive"
                  size="icon-sm"
                  onClick={() => removeField(field.key)}
                  disabled={saving}
                  aria-label={`Remove field ${field.name || field.displayName || "unnamed"}`}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel className="text-sm">Display name</FieldLabel>
                  <Input
                    value={field.displayName}
                    onChange={(e) => updateField(field.key, { displayName: e.target.value })}
                    placeholder="e.g. Invoice Number"
                    disabled={saving}
                  />
                </Field>
                <Field>
                  <FieldLabel className="text-sm">Description</FieldLabel>
                  <Input
                    value={field.description}
                    onChange={(e) => updateField(field.key, { description: e.target.value })}
                    placeholder="Optional"
                    disabled={saving || field.isDefault}
                  />
                  {field.isDefault && (
                    <FieldDescription>Default field descriptions are locked.</FieldDescription>
                  )}
                </Field>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <Field>
                  <div className="flex items-center gap-1">
                    <FieldLabel className="text-sm">Required</FieldLabel>
                    <InfoHint label="Every record needs a value for this field." />
                  </div>
                  <Switch
                    checked={field.isRequired}
                    onCheckedChange={(checked) => updateField(field.key, { isRequired: checked })}
                    disabled={saving}
                    aria-label={`Mark ${field.name || field.displayName || "field"} as required`}
                  />
                </Field>
                <Field>
                  <div className="flex items-center gap-1">
                    <FieldLabel className="text-sm">Unique</FieldLabel>
                    <InfoHint label="No two records can have the same value." />
                  </div>
                  <Switch
                    checked={field.isUnique}
                    onCheckedChange={(checked) => updateField(field.key, { isUnique: checked })}
                    disabled={saving}
                    aria-label={`Mark ${field.name || field.displayName || "field"} as unique`}
                  />
                </Field>
                <Field>
                  <div className="flex items-center gap-1">
                    <FieldLabel className="text-sm">Confidential</FieldLabel>
                    <InfoHint label="Prevents agents from seeing this field's values." />
                  </div>
                  <Switch
                    checked={field.isSensitive}
                    onCheckedChange={(checked) => updateField(field.key, { isSensitive: checked })}
                    disabled={saving}
                    aria-label={`Mark ${field.name || field.displayName || "field"} as confidential`}
                  />
                </Field>
              </div>
              {field.fieldType === "enum" && (
                <Field className="mt-3">
                  <FieldLabel className="text-sm">Options</FieldLabel>
                  <Input
                    value={field.enumOptionsText}
                    onChange={(e) => updateField(field.key, { enumOptionsText: e.target.value })}
                    placeholder="e.g. high, low, medium"
                    disabled={saving}
                  />
                  <FieldDescription>Comma-separated list of allowed values.</FieldDescription>
                </Field>
              )}
            </div>
          ))}
        </div>
      </section>

      <div className="sticky bottom-0 z-10 mt-10 flex justify-end gap-2 border-t bg-background py-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => router.push(backHref)}
          disabled={saving}
        >
          Cancel
        </Button>
        <Button type="submit" disabled={saving}>
          {saving
            ? isEdit
              ? "Saving…"
              : "Creating…"
            : isEdit
              ? "Save changes"
              : "Create entity"}
        </Button>
      </div>
    </form>
  );
}