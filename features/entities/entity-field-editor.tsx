"use client";

import { Trash2 } from "lucide-react";

import { InfoHint } from "@/components/info-hint";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { FIELD_TYPES } from "@/lib/field-types";
import type { FieldRow } from "./entity-types";

interface EntityFieldEditorProps {
  field: FieldRow;
  /** Saving; controls pause. */
  disabled: boolean;
  onUpdate: (updates: Partial<FieldRow>) => void;
  onRemove: () => void;
}

/**
 * One field row in the entity form: name/type, display name/description,
 * modifier switches, and enum options. Existing fields have an immutable
 * name/type; default fields have a locked description.
 */
export function EntityFieldEditor({
  field,
  disabled,
  onUpdate,
  onRemove,
}: EntityFieldEditorProps) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_12rem_auto]">
        <Field>
          <FieldLabel className="text-sm">Field name</FieldLabel>
          <Input
            value={field.name}
            onChange={(e) => onUpdate({ name: e.target.value })}
            placeholder="e.g. invoice_number"
            disabled={disabled || Boolean(field.id)}
          />
        </Field>
        <Field>
          <FieldLabel className="text-sm">Type</FieldLabel>
          <Select
            value={field.fieldType}
            onValueChange={(value) => {
              const next = value ?? "";
              onUpdate({
                fieldType: next,
                enumOptionsText: next === "enum" ? field.enumOptionsText : "",
              });
            }}
            disabled={disabled || Boolean(field.id)}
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
          onClick={onRemove}
          disabled={disabled}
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
            onChange={(e) => onUpdate({ displayName: e.target.value })}
            placeholder="e.g. Invoice Number"
            disabled={disabled}
          />
        </Field>
        <Field>
          <FieldLabel className="text-sm">Description</FieldLabel>
          <Input
            value={field.description}
            onChange={(e) => onUpdate({ description: e.target.value })}
            placeholder="Optional"
            disabled={disabled || field.isDefault}
          />
          {field.isDefault && (
            <FieldDescription>Default field descriptions are locked.</FieldDescription>
          )}
        </Field>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field>
          <div className="flex items-center gap-1">
            <FieldLabel className="text-sm">Required</FieldLabel>
            <InfoHint label="Every record needs a value for this field." />
          </div>
          <Switch
            checked={field.isRequired}
            onCheckedChange={(checked) => onUpdate({ isRequired: checked })}
            disabled={disabled}
            aria-label={`Mark ${field.name || field.displayName || "field"} as required`}
          />
        </Field>
        <Field>
          <div className="flex items-center gap-1">
            <FieldLabel className="text-sm">Confidential</FieldLabel>
            <InfoHint label="Prevents agents from seeing this field's values." />
          </div>
          <Switch
            checked={field.isSensitive}
            onCheckedChange={(checked) => onUpdate({ isSensitive: checked })}
            disabled={disabled}
            aria-label={`Mark ${field.name || field.displayName || "field"} as confidential`}
          />
        </Field>
      </div>
      {field.fieldType === "enum" && (
        <Field className="mt-3">
          <FieldLabel className="text-sm">Options</FieldLabel>
          <Input
            value={field.enumOptionsText}
            onChange={(e) => onUpdate({ enumOptionsText: e.target.value })}
            placeholder="e.g. high, low, medium"
            disabled={disabled}
          />
          <FieldDescription>Comma-separated list of allowed values.</FieldDescription>
        </Field>
      )}
    </div>
  );
}