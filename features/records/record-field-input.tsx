"use client";

import { Minus, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Field,
  FieldDescription,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { COUNTRY_ITEMS } from "@/lib/countries";
import {
  sanitizeDecimalInput,
  sanitizePhoneInput,
  stepNumericValue,
} from "@/lib/numeric";
import type { FormValue, RecordField } from "./record-types";
import {
  fieldLabel,
  inputType,
  placeholderFor,
  stripSensitiveSentence,
} from "./record-form-utils";

interface RecordFieldInputProps {
  field: RecordField;
  /** DOM id for the control and its description/error associations. */
  inputId: string;
  value: FormValue;
  error?: string;
  disabled: boolean;
  /** Selected dial code for phone fields. */
  phoneCountry: string;
  onValueChange: (value: FormValue) => void;
  onPhoneCountryChange: (country: string) => void;
}

/** Field label: name, purple required asterisk, and a Sensitive tag for
 *  confidential fields. */
function FieldLabelText({ field }: { field: RecordField }) {
  return (
    <>
      <span className="inline-flex items-center gap-0.5">
        {fieldLabel(field)}
        {field.is_required && (
          <span className="text-primary" aria-hidden="true">
            *
          </span>
        )}
      </span>
      {field.is_sensitive && (
        <Badge
          variant="outline"
          className="border-primary/40 bg-primary/10 text-primary"
        >
          Sensitive
        </Badge>
      )}
    </>
  );
}

/**
 * Renders one record field control according to its field type (boolean
 * row, enum select, stepped number, phone with country selector, or plain
 * input), including label, helper text, and validation error.
 */
export function RecordFieldInput({
  field,
  inputId,
  value,
  error,
  disabled,
  phoneCountry,
  onValueChange,
  onPhoneCountryChange,
}: RecordFieldInputProps) {
  const label = fieldLabel(field);
  const raw = value;
  const stringValue = typeof raw === "string" ? raw : "";
  const helperDescription = field.is_sensitive
    ? stripSensitiveSentence(field.description)
    : field.description;
  const helperId = helperDescription ? `${inputId}-description` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;
  const describedBy = [helperId, errorId].filter(Boolean).join(" ") || undefined;

  if (field.field_type === "boolean") {
    return (
      <Field className="sm:col-span-2">
        <div className="flex items-center justify-between gap-4 rounded-lg border px-3 py-2.5">
          <div className="min-w-0 space-y-0.5">
            <FieldLabel htmlFor={inputId}>
              <FieldLabelText field={field} />
            </FieldLabel>
            {helperDescription && (
              <FieldDescription id={helperId}>
                {helperDescription}
              </FieldDescription>
            )}
            {error && (
              <p id={errorId} role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs text-muted-foreground">
              {raw ? "Yes" : "No"}
            </span>
            <Switch
              id={inputId}
              checked={Boolean(raw)}
              onCheckedChange={onValueChange}
              disabled={disabled}
              aria-label={label}
              aria-describedby={describedBy}
            />
          </div>
        </div>
      </Field>
    );
  }

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={inputId}>
        <FieldLabelText field={field} />
      </FieldLabel>
      {field.field_type === "enum" ? (
        <Select
          value={stringValue || null}
          onValueChange={(value) => {
            if (typeof value === "string") {
              onValueChange(value);
            }
          }}
          disabled={disabled}
        >
          <SelectTrigger
            id={inputId}
            className="w-full"
            aria-label={label}
            aria-describedby={describedBy}
            aria-required={field.is_required}
            aria-invalid={error ? true : undefined}
          >
            <SelectValue placeholder="Select an option..." />
          </SelectTrigger>
          <SelectContent>
            {field.enum_options.map((option) => (
              <SelectItem key={option} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : field.field_type === "number" ? (
        <InputGroup>
          <InputGroupInput
            id={inputId}
            type="text"
            inputMode="decimal"
            value={stringValue}
            onChange={(e) => onValueChange(sanitizeDecimalInput(e.target.value))}
            disabled={disabled}
            placeholder={placeholderFor(field)}
            required={field.is_required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
          />
          <InputGroupAddon align="inline-end" className="gap-0.5 pr-1">
            <InputGroupButton
              size="icon-xs"
              onClick={() => onValueChange(stepNumericValue(stringValue, -1))}
              disabled={disabled}
              aria-label={`Decrease ${label}`}
            >
              <Minus />
            </InputGroupButton>
            <InputGroupButton
              size="icon-xs"
              onClick={() => onValueChange(stepNumericValue(stringValue, 1))}
              disabled={disabled}
              aria-label={`Increase ${label}`}
            >
              <Plus />
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>
      ) : field.field_type === "phone" ? (
        <div className="flex gap-2">
          <Select
            items={COUNTRY_ITEMS}
            value={phoneCountry}
            onValueChange={(value) => {
              if (typeof value === "string") {
                onPhoneCountryChange(value);
              }
            }}
            disabled={disabled}
          >
            <SelectTrigger
              className="w-[10.5rem] shrink-0"
              aria-label={`Country for ${label}`}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {COUNTRY_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            id={inputId}
            type="tel"
            value={stringValue}
            onChange={(e) => onValueChange(sanitizePhoneInput(e.target.value))}
            disabled={disabled}
            placeholder="555 123 4567"
            required={field.is_required}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
          />
        </div>
      ) : (
        <Input
          id={inputId}
          type={inputType(field.field_type)}
          value={stringValue}
          onChange={(e) => onValueChange(e.target.value)}
          disabled={disabled}
          placeholder={placeholderFor(field)}
          required={field.is_required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />
      )}
      {helperDescription && (
        <FieldDescription id={helperId}>
          {helperDescription}
        </FieldDescription>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </Field>
  );
}