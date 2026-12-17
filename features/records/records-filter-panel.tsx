"use client";

import { useRef, useState } from "react";
import { AlertCircle, Plus, Trash2 } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { sanitizeDecimalInput } from "@/lib/numeric";
import {
  NO_VALUE_OPS,
  type FilterDraft,
  type FilterableField,
  type RecordFilterPayload,
} from "./records-types";
import {
  buildFilterPayload,
  fieldLabel,
  operatorLabel,
  operatorsFor,
} from "./records-utils";

interface RecordsFilterPanelProps {
  /** Filterable fields in display order. */
  fields: FilterableField[];
  /** Filter metadata is still loading. */
  loading: boolean;
  /** Filter metadata failed to load. */
  error: string | null;
  /** Records are loading; controls pause. */
  disabled: boolean;
  /** How many filter sets are currently applied. */
  appliedCount: number;
  /** Called with validated payloads when the user applies the drafts. */
  onApply: (filters: RecordFilterPayload[]) => void;
  /** Called when the user clears; the parent resets applied filters. */
  onClear: () => void;
}

function FilterValueInput({
  field,
  draft,
  disabled,
  onChange,
}: {
  field: FilterableField | undefined;
  draft: FilterDraft;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  if (!field) {
    return <Input value="" disabled placeholder="Choose a field first" aria-label="Filter value" />;
  }

  if (NO_VALUE_OPS.has(draft.op)) {
    return (
      <div className="flex h-8 items-center px-2 text-xs text-muted-foreground">
        No value needed
      </div>
    );
  }

  const label = `Value for ${fieldLabel(field)}`;

  if (field.field_type === "enum" && draft.op !== "in") {
    return (
      <Select
        items={field.enum_options.map((option) => ({ value: option, label: option }))}
        value={draft.value || null}
        onValueChange={(value) => {
          if (typeof value === "string") {
            onChange(value);
          }
        }}
        disabled={disabled}
      >
        <SelectTrigger className="w-full" aria-label={label}>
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
    );
  }

  if (field.field_type === "boolean") {
    return (
      <Select
        items={[
          { value: "true", label: "True / Yes" },
          { value: "false", label: "False / No" },
        ]}
        value={draft.value || null}
        onValueChange={(value) => {
          if (typeof value === "string") {
            onChange(value);
          }
        }}
        disabled={disabled}
      >
        <SelectTrigger className="w-full" aria-label={label}>
          <SelectValue placeholder="Select true or false..." />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="true">True / Yes</SelectItem>
          <SelectItem value="false">False / No</SelectItem>
        </SelectContent>
      </Select>
    );
  }

  if (field.field_type === "date") {
    return (
      <Input
        type="date"
        value={draft.value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label={label}
      />
    );
  }

  if (field.field_type === "datetime") {
    return (
      <Input
        type="datetime-local"
        value={draft.value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-label={label}
      />
    );
  }

  if (field.field_type === "number") {
    return (
      <Input
        type="text"
        inputMode="decimal"
        value={draft.value}
        onChange={(e) => onChange(sanitizeDecimalInput(e.target.value))}
        disabled={disabled}
        placeholder="0"
        aria-label={label}
      />
    );
  }

  const placeholder =
    draft.op === "in"
      ? field.field_type === "enum"
        ? "Option 1, Option 2..."
        : "Value 1, Value 2..."
      : draft.op === "like"
        ? "Pattern, e.g. %value%"
        : draft.op === "ilike"
          ? "Contains..."
          : "Value";

  return (
    <Input
      type="text"
      value={draft.value}
      onChange={(e) => onChange(e.target.value)}
      disabled={disabled}
      placeholder={placeholder}
      aria-label={label}
    />
  );
}

/**
 * Filter builder for the records browser. Owns the draft filters and their
 * validation; applying hands validated payloads to the parent, which drives
 * the records fetch.
 */
export function RecordsFilterPanel({
  fields,
  loading,
  error,
  disabled,
  appliedCount,
  onApply,
  onClear,
}: RecordsFilterPanelProps) {
  const [drafts, setDrafts] = useState<FilterDraft[]>([]);
  const [filterError, setFilterError] = useState<string | null>(null);
  const draftIdRef = useRef(0);

  function newDraft(field: FilterableField): FilterDraft {
    draftIdRef.current += 1;
    return {
      id: `filter-${draftIdRef.current}`,
      field: field.name,
      op: operatorsFor(field)[0],
      value: "",
    };
  }

  function addFilter() {
    const first = fields[0];
    if (!first) {
      return;
    }
    setFilterError(null);
    setDrafts((current) => [...current, newDraft(first)]);
  }

  function updateFilter(id: string, patch: Partial<FilterDraft>) {
    setFilterError(null);
    setDrafts((current) =>
      current.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)),
    );
  }

  function changeFilterField(id: string, fieldName: string) {
    const field = fields.find((entry) => entry.name === fieldName);
    if (!field) {
      return;
    }
    updateFilter(id, {
      field: field.name,
      op: operatorsFor(field)[0],
      value: "",
    });
  }

  function removeFilter(id: string) {
    setFilterError(null);
    setDrafts((current) => current.filter((draft) => draft.id !== id));
  }

  function clearFilters() {
    setFilterError(null);
    setDrafts([]);
    onClear();
  }

  function applyFilters() {
    if (drafts.length === 0) {
      clearFilters();
      return;
    }
    const next: RecordFilterPayload[] = [];
    for (const draft of drafts) {
      const field = fields.find((entry) => entry.name === draft.field);
      if (!field) {
        setFilterError("Choose a field for every filter");
        return;
      }
      const { filter, error: buildError } = buildFilterPayload(draft, field);
      if (buildError || !filter) {
        setFilterError(buildError ?? "Invalid filter");
        return;
      }
      next.push(filter);
    }
    setFilterError(null);
    onApply(next);
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Filters</p>
          <p className="text-xs text-muted-foreground">
            Combine filters with AND. Fields and operators come from the record service.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={addFilter}
            disabled={loading || fields.length === 0}
          >
            <Plus className="size-4" />
            Add filter
          </Button>
          {(drafts.length > 0 || appliedCount > 0) && (
            <Button type="button" variant="ghost" size="sm" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-2">
          <Skeleton className="h-8 w-full" />
        </div>
      ) : error ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t load filters</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      ) : fields.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No filterable fields are available for this entity.
        </p>
      ) : drafts.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {appliedCount > 0
            ? `${appliedCount} filter${appliedCount === 1 ? "" : "s"} applied. Add another filter to refine the results.`
            : "No filters applied. Add a filter to narrow down the records."}
        </p>
      ) : (
        <div className="space-y-2">
          {drafts.map((draft) => {
            const field = fields.find((entry) => entry.name === draft.field);
            const operators = operatorsFor(field);
            return (
              <div
                key={draft.id}
                className="grid gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.4fr)_auto]"
              >
                <Select
                  items={fields.map((option) => ({
                    value: option.name,
                    label: fieldLabel(option),
                  }))}
                  value={draft.field}
                  onValueChange={(value) => {
                    if (typeof value === "string") {
                      changeFilterField(draft.id, value);
                    }
                  }}
                  disabled={disabled}
                >
                  <SelectTrigger className="w-full" aria-label="Filter field">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fields.map((option) => (
                      <SelectItem key={option.name} value={option.name}>
                        {fieldLabel(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <Select
                  items={operators.map((op) => ({
                    value: op,
                    label: operatorLabel(op),
                  }))}
                  value={draft.op}
                  onValueChange={(value) => {
                    if (typeof value === "string") {
                      updateFilter(draft.id, {
                        op: value,
                        value: NO_VALUE_OPS.has(value) ? "" : draft.value,
                      });
                    }
                  }}
                  disabled={disabled}
                >
                  <SelectTrigger className="w-full" aria-label="Filter operator">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {operators.map((op) => (
                      <SelectItem key={op} value={op}>
                        {operatorLabel(op)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <FilterValueInput
                  field={field}
                  draft={draft}
                  disabled={disabled}
                  onChange={(value) => updateFilter(draft.id, { value })}
                />

                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => removeFilter(draft.id)}
                  aria-label="Remove filter"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            );
          })}

          {filterError && (
            <p role="alert" className="text-xs text-destructive">
              {filterError}
            </p>
          )}

          <div className="flex justify-end">
            <Button
              type="button"
              size="sm"
              onClick={applyFilters}
              disabled={disabled}
            >
              Apply filters
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}