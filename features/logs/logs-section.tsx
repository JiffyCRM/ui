"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useOrganization } from "@/features/organization/use-organization";
import { OrgHeader } from "@/features/organization/org-header";
import { EVENT_TYPE_OPTIONS } from "./log-types";
import { LogsTable } from "./logs-table";
import { useLogFilterOptions, type FilterOption } from "./use-log-filter-options";
import { useLogs, type AgenticFilter, type LogFilters, type LogSort } from "./use-logs";

interface LogsSectionProps {
  organizationId: string;
}

/** A labeled subject dropdown with an "All" default; empty value clears it. */
function SubjectSelect({
  id,
  label,
  placeholder,
  value,
  options,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  options: FilterOption[];
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  return (
    <div className="space-y-1">
      <Label htmlFor={id} className="text-xs text-muted-foreground">
        {label}
      </Label>
      <Select
        value={value}
        onValueChange={(next) => onChange(typeof next === "string" ? next : "")}
        disabled={disabled}
      >
        <SelectTrigger id={id} className="w-44" aria-label={label}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__all__">{placeholder}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/**
 * The read-only audit log page: a filter/sort toolbar (event type, created
 * date range, person/entity/role/field subjects, agentic) over a paginated
 * table of server-rendered sentences. Names are resolved server-side; only
 * rendered text and hover-only ids reach the browser.
 */
export function LogsSection({ organizationId }: LogsSectionProps) {
  const { organization, loading: orgLoading, error: orgError } = useOrganization(organizationId);
  const filterOptions = useLogFilterOptions(organizationId);

  const [filters, setFilters] = useState<LogFilters>({
    eventType: "",
    from: "",
    to: "",
    sort: "desc",
    involvesUser: "",
    entity: "",
    role: "",
    field: "",
    agentic: "",
  });

  const patch = (next: Partial<LogFilters>) => {
    setFilters((current) => ({ ...current, ...next }));
    // Any filter change resets to the first page.
    logs.setPage(1);
  };

  const logs = useLogs(organizationId, filters);

  const hasActiveFilters = Boolean(
    filters.eventType ||
      filters.from ||
      filters.to ||
      filters.involvesUser ||
      filters.entity ||
      filters.role ||
      filters.field ||
      filters.agentic,
  );
  const clearFilters = () => {
    setFilters({
      eventType: "",
      from: "",
      to: "",
      sort: filters.sort,
      involvesUser: "",
      entity: "",
      role: "",
      field: "",
      agentic: "",
    });
    logs.setPage(1);
  };

  // The Select control uses a sentinel for "All" so an empty value still
  // renders a selected item; map it back to "" for the filter state.
  const selectValue = (value: string) => (value === "" ? "__all__" : value);

  if (orgLoading) {
    return (
      <div className="space-y-4 p-4">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  return (
    <>
      <OrgHeader organization={organization} loading={orgLoading} error={orgError} />

      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">Audit log</h2>
          <Button variant="outline" size="sm" onClick={logs.reload}>
            Refresh
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="log-event-filter" className="text-xs text-muted-foreground">
              Event
            </Label>
            <Select
              value={selectValue(filters.eventType)}
              onValueChange={(value) =>
                patch({ eventType: typeof value === "string" && value !== "__all__" ? value : "" })
              }
            >
              <SelectTrigger id="log-event-filter" className="w-52" aria-label="Filter by event type">
                <SelectValue placeholder="All events" />
              </SelectTrigger>
              <SelectContent>
                {EVENT_TYPE_OPTIONS.map((option) => (
                  <SelectItem key={option.value || "__all__"} value={option.value || "__all__"}>
                    {option.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1">
            <Label htmlFor="log-from-filter" className="text-xs text-muted-foreground">
              From
            </Label>
            <Input
              id="log-from-filter"
              type="date"
              className="w-44"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(event) => patch({ from: event.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="log-to-filter" className="text-xs text-muted-foreground">
              To
            </Label>
            <Input
              id="log-to-filter"
              type="date"
              className="w-44"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(event) => patch({ to: event.target.value })}
            />
          </div>

          <div className="space-y-1">
            <Label htmlFor="log-sort" className="text-xs text-muted-foreground">
              Sort
            </Label>
            <Select
              value={filters.sort}
              onValueChange={(value) => {
                if (value === "asc" || value === "desc") {
                  patch({ sort: value as LogSort });
                }
              }}
            >
              <SelectTrigger id="log-sort" className="w-44" aria-label="Sort by date">
                <SelectValue placeholder="Newest first" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="desc">Newest first</SelectItem>
                <SelectItem value="asc">Oldest first</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {hasActiveFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <SubjectSelect
            id="log-person-filter"
            label="Person (involved)"
            placeholder="Anyone"
            value={selectValue(filters.involvesUser)}
            options={filterOptions.persons}
            disabled={filterOptions.loading}
            onChange={(value) => patch({ involvesUser: value === "__all__" ? "" : value })}
          />
          <SubjectSelect
            id="log-entity-filter"
            label="Entity"
            placeholder="Any entity"
            value={selectValue(filters.entity)}
            options={filterOptions.entities}
            disabled={filterOptions.loading}
            onChange={(value) => patch({ entity: value === "__all__" ? "" : value })}
          />
          <SubjectSelect
            id="log-role-filter"
            label="Role"
            placeholder="Any role"
            value={selectValue(filters.role)}
            options={filterOptions.roles}
            disabled={filterOptions.loading}
            onChange={(value) => patch({ role: value === "__all__" ? "" : value })}
          />
          <SubjectSelect
            id="log-field-filter"
            label="Field"
            placeholder="Any field"
            value={selectValue(filters.field)}
            options={filterOptions.fields}
            disabled={filterOptions.loading}
            onChange={(value) => patch({ field: value === "__all__" ? "" : value })}
          />
          <div className="space-y-1">
            <Label htmlFor="log-agentic-filter" className="text-xs text-muted-foreground">
              Performed by
            </Label>
            <Select
              value={filters.agentic === "" ? "__all__" : filters.agentic}
              onValueChange={(value) =>
                patch({ agentic: (value === "__all__" ? "" : value) as AgenticFilter })
              }
            >
              <SelectTrigger id="log-agentic-filter" className="w-44" aria-label="Filter by performer">
                <SelectValue placeholder="Anyone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__all__">Anyone</SelectItem>
                <SelectItem value="false">A user</SelectItem>
                <SelectItem value="true">An agent</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <LogsTable
          entries={logs.entries}
          loading={logs.loading}
          page={logs.page}
          totalPages={logs.totalPages}
          totalCount={logs.totalCount}
          onPageChange={logs.setPage}
          onClearFilters={clearFilters}
        />
      </div>
    </>
  );
}
