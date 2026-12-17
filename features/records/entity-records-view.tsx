"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, ChevronLeft, ChevronRight, RotateCw } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";
import { useToastManager } from "@/components/ui/toast";
import { DeleteRecordDialog } from "./delete-record-dialog";
import { RecordsFilterPanel } from "./records-filter-panel";
import { RecordsSortPanel } from "./records-sort-panel";
import { RecordsTable } from "./records-table";
import {
  PAGE_SIZE,
  type CrmRecord,
  type FilterableField,
  type RecordEntity,
  type RecordFilterPayload,
  type SortCriterion,
} from "./records-types";
import { orderFilterFields, recordLabel } from "./records-utils";

interface EntityRecordsViewProps {
  organizationId: string;
  entity: RecordEntity;
}

/**
 * Records browser for an entity. Filter fields, operators, enum options, and
 * value types are driven by the record service's ListFilterableFields RPC so
 * the UI only offers filters the backend can actually evaluate. This component
 * owns the fetch state and composition; the filter, sort, and table panels
 * are presentational siblings.
 */
export function EntityRecordsView({ organizationId, entity }: EntityRecordsViewProps) {
  const router = useRouter();
  const { add } = useToastManager();

  const [filterableFields, setFilterableFields] = useState<FilterableField[]>([]);
  const [fieldsLoading, setFieldsLoading] = useState(true);
  const [fieldsError, setFieldsError] = useState<string | null>(null);

  const [appliedFilters, setAppliedFilters] = useState<RecordFilterPayload[]>([]);

  const [records, setRecords] = useState<CrmRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  // Multi-metric sorting with priority: criteria apply in order, so a tie on
  // the first is broken by the second, and so on. The service appends the
  // unique record id as a final tiebreaker for stable pagination.
  const [sortCriteria, setSortCriteria] = useState<SortCriterion[]>([
    { id: "sort-initial", field: "created_at", direction: "desc" },
  ]);

  const [canUpdateRecords, setCanUpdateRecords] = useState(false);
  const [canDeleteRecords, setCanDeleteRecords] = useState(false);
  const [deleteRecordTarget, setDeleteRecordTarget] = useState<CrmRecord | null>(null);
  const [deletingRecord, setDeletingRecord] = useState(false);

  // Remounts the filter panel (resetting its drafts) when filters are cleared
  // from outside the panel, e.g. the empty state's "Clear filters".
  const [filterPanelNonce, setFilterPanelNonce] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setFieldsLoading(true);
      setFieldsError(null);
      try {
        const response = await fetch(
          `/api/organizations/${organizationId}/entities/${entity.id}/records/fields`,
        );
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(body?.details || body?.error || "Failed to load filters");
        }
        if (!cancelled) {
          setFilterableFields(Array.isArray(body?.fields) ? body.fields : []);
        }
      } catch (err) {
        if (!cancelled) {
          setFilterableFields([]);
          setFieldsError(
            err instanceof Error ? err.message : "Failed to load filters",
          );
        }
      } finally {
        if (!cancelled) {
          setFieldsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId, entity.id]);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();
    void (async () => {
      setRecordsLoading(true);
      setRecordsError(null);
      try {
        const params = new URLSearchParams();
        if (appliedFilters.length > 0) {
          params.set("filters", JSON.stringify(appliedFilters));
        }
        if (sortCriteria.length > 0) {
          params.set(
            "sort",
            JSON.stringify(
              sortCriteria.map(({ field, direction }) => ({
                field,
                direction,
              })),
            ),
          );
        }
        params.set("limit", String(PAGE_SIZE));
        params.set("offset", String(page * PAGE_SIZE));
        const response = await fetch(
          `/api/organizations/${organizationId}/entities/${entity.id}/records?${params.toString()}`,
          { signal: controller.signal },
        );
        const body = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(body?.details || body?.error || "Failed to fetch records");
        }
        if (!cancelled) {
          setRecords(Array.isArray(body?.records) ? body.records : []);
          setTotalCount(Number(body?.totalCount ?? 0));
          setCanUpdateRecords(Boolean(body?.canUpdateRecords));
          setCanDeleteRecords(Boolean(body?.canDeleteRecords));
        }
      } catch (err) {
        if (!cancelled) {
          setRecords([]);
          setTotalCount(0);
          setRecordsError(
            err instanceof Error ? err.message : "Failed to fetch records",
          );
        }
      } finally {
        if (!cancelled) {
          setRecordsLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [organizationId, entity.id, appliedFilters, sortCriteria, page, reloadKey]);

  const orderedFilterFields = useMemo(
    () => orderFilterFields(filterableFields, entity.fields),
    [filterableFields, entity.fields],
  );
  const sortedEntityFields = useMemo(
    () => [...entity.fields].sort((a, b) => a.sort_order - b.sort_order),
    [entity.fields],
  );

  function applyFilters(filters: RecordFilterPayload[]) {
    setAppliedFilters(filters);
    setPage(0);
  }

  function clearFilters() {
    setAppliedFilters([]);
    setPage(0);
    setFilterPanelNonce((current) => current + 1);
  }

  function changeSortCriteria(criteria: SortCriterion[]) {
    setSortCriteria(criteria);
    setPage(0);
  }

  function editRecord(record: CrmRecord) {
    router.push(
      `/organizations/${organizationId}/entities/${entity.name}/records/${record.id}/edit`,
    );
  }

  async function handleDeleteRecord() {
    const target = deleteRecordTarget;
    if (!target || deletingRecord) {
      return;
    }
    setDeletingRecord(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/entities/${entity.id}/records/${target.id}`,
        { method: "DELETE" },
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.details || body?.error || "Failed to delete record");
      }
      setDeleteRecordTarget(null);
      add({ title: "Success", description: "Record deleted", type: "success" });
      // Step back a page when the current one just became empty.
      if (records.length === 1 && page > 0) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((current) => current + 1);
      }
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to delete record",
        type: "error",
      });
    } finally {
      setDeletingRecord(false);
    }
  }

  const start = page * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, totalCount);
  const hasMore = start + PAGE_SIZE < totalCount;

  return (
    <div className="space-y-4">
      {!recordsLoading && !recordsError && totalCount > 0 && (
        <p className="text-sm text-muted-foreground">
          {totalCount.toLocaleString()}{" "}
          {totalCount === 1 ? "record" : "records"} total
        </p>
      )}

      <RecordsFilterPanel
        key={filterPanelNonce}
        fields={orderedFilterFields}
        loading={fieldsLoading}
        error={fieldsError}
        disabled={recordsLoading}
        appliedCount={appliedFilters.length}
        onApply={applyFilters}
        onClear={() => {
          setAppliedFilters([]);
          setPage(0);
        }}
      />

      <RecordsSortPanel
        fields={orderedFilterFields}
        loading={fieldsLoading}
        disabled={recordsLoading}
        criteria={sortCriteria}
        onChange={changeSortCriteria}
      />

      {recordsError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t load records</AlertTitle>
          <AlertDescription>{recordsError}</AlertDescription>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-2"
            onClick={() => setReloadKey((current) => current + 1)}
          >
            <RotateCw className="size-4" />
            Retry
          </Button>
        </Alert>
      ) : recordsLoading ? (
        <div className="space-y-2">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : records.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <AlertCircle />
            </EmptyMedia>
            <EmptyTitle>
              {appliedFilters.length > 0 ? "No matching records" : "No records yet"}
            </EmptyTitle>
            <EmptyDescription>
              {appliedFilters.length > 0
                ? "No records match the current filters. Try changing or clearing them."
                : `Create the first ${entity.display_name} record to see it here.`}
            </EmptyDescription>
          </EmptyHeader>
          {appliedFilters.length > 0 && (
            <EmptyContent>
              <Button type="button" variant="outline" onClick={clearFilters}>
                Clear filters
              </Button>
            </EmptyContent>
          )}
        </Empty>
      ) : (
        <RecordsTable
          records={records}
          fields={sortedEntityFields}
          canUpdate={canUpdateRecords}
          canDelete={canDeleteRecords}
          onEdit={editRecord}
          onDelete={setDeleteRecordTarget}
        />
      )}

      {!recordsLoading && !recordsError && totalCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            Showing {start + 1}–{end} of {totalCount}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              disabled={page === 0 || recordsLoading}
            >
              <ChevronLeft className="size-4" />
              Previous
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((current) => current + 1)}
              disabled={!hasMore || recordsLoading}
            >
              Next
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      )}

      <DeleteRecordDialog
        open={deleteRecordTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteRecordTarget(null);
          }
        }}
        recordLabel={
          deleteRecordTarget ? recordLabel(deleteRecordTarget, sortedEntityFields) : null
        }
        deleting={deletingRecord}
        onDelete={() => void handleDeleteRecord()}
      />
    </div>
  );
}