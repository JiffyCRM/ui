"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { FilterableField, SortCriterion } from "./records-types";
import { fieldLabel } from "./records-utils";

interface RecordsSortPanelProps {
  /** Sortable fields in display order. */
  fields: FilterableField[];
  /** Sort options are still loading. */
  loading: boolean;
  /** Records are loading; controls pause. */
  disabled: boolean;
  /** The active criteria, in priority order. */
  criteria: SortCriterion[];
  /** Called with the new criteria list on every change. */
  onChange: (criteria: SortCriterion[]) => void;
}

/**
 * Multi-metric sort builder. Criteria apply in order — a tie on the first is
 * broken by the second, and so on. The parent owns the criteria (they drive
 * the records fetch) and resets pagination on change.
 */
export function RecordsSortPanel({
  fields,
  loading,
  disabled,
  criteria,
  onChange,
}: RecordsSortPanelProps) {
  function addCriterion() {
    const first = fields[0];
    if (!first) {
      return;
    }
    onChange([
      ...criteria,
      { id: crypto.randomUUID(), field: first.name, direction: "asc" },
    ]);
  }

  function updateCriterion(id: string, patch: Partial<SortCriterion>) {
    onChange(
      criteria.map((criterion) =>
        criterion.id === id ? { ...criterion, ...patch } : criterion,
      ),
    );
  }

  function moveCriterion(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= criteria.length) {
      return;
    }
    const next = [...criteria];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  }

  function removeCriterion(id: string) {
    onChange(criteria.filter((criterion) => criterion.id !== id));
  }

  return (
    <div className="space-y-3 rounded-lg border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Sort</p>
          <p className="text-xs text-muted-foreground">
            Criteria apply in order: when one ties, the next breaks it.
          </p>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={addCriterion}
          disabled={loading || fields.length === 0}
        >
          <Plus className="size-4" />
          Add sort
        </Button>
      </div>

      {criteria.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No sort criteria — newest first by default.
        </p>
      ) : (
        <div className="space-y-2">
          {criteria.map((criterion, index) => (
            <div
              key={criterion.id}
              className="grid gap-2 sm:grid-cols-[auto_minmax(0,1.3fr)_minmax(0,0.8fr)_repeat(3,auto)]"
            >
              <span className="flex h-8 items-center text-xs text-muted-foreground">
                {index + 1}
              </span>
              <Select
                items={fields.map((option) => ({
                  value: option.name,
                  label: fieldLabel(option),
                }))}
                value={criterion.field}
                onValueChange={(value) => {
                  if (typeof value === "string") {
                    updateCriterion(criterion.id, { field: value });
                  }
                }}
                disabled={loading || disabled}
              >
                <SelectTrigger className="w-full" aria-label="Sort field">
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
                value={criterion.direction}
                onValueChange={(value) => {
                  if (value === "asc" || value === "desc") {
                    updateCriterion(criterion.id, { direction: value });
                  }
                }}
                disabled={loading || disabled}
              >
                <SelectTrigger className="w-full" aria-label="Sort direction">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="asc">Ascending</SelectItem>
                  <SelectItem value="desc">Descending</SelectItem>
                </SelectContent>
              </Select>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => moveCriterion(index, -1)}
                disabled={index === 0 || disabled}
                aria-label="Move sort criterion up"
              >
                <ArrowUp className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => moveCriterion(index, 1)}
                disabled={index === criteria.length - 1 || disabled}
                aria-label="Move sort criterion down"
              >
                <ArrowDown className="size-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => removeCriterion(criterion.id)}
                disabled={disabled}
                aria-label="Remove sort criterion"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}