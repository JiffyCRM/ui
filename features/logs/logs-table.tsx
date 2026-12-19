"use client";

import { ScrollText } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";
import { Card, CardContent } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";

import type { RenderedLogEntry } from "./log-types";

interface LogsTableProps {
  entries: RenderedLogEntry[];
  loading: boolean;
  page: number;
  totalPages: number;
  totalCount: number;
  onPageChange: (page: number) => void;
  onClearFilters: () => void;
}

/**
 * Read-only audit table: server-rendered sentence plus the entry's
 * timestamp. Full UUIDs ride in the row's `title` attribute (hover) only,
 * never as visible text.
 */
export function LogsTable({
  entries,
  loading,
  page,
  totalPages,
  totalCount,
  onPageChange,
  onClearFilters,
}: LogsTableProps) {
  if (loading) {
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <ScrollText />
          </EmptyMedia>
          <EmptyTitle>No log entries</EmptyTitle>
          <EmptyDescription>
            Nothing matches the current filters yet. Actions inside this
            organization will appear here.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button variant="outline" onClick={onClearFilters}>
            Clear filters
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  const current = Math.min(page, totalPages);

  return (
    <>
      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Action</TableHead>
                <TableHead className="w-56 whitespace-nowrap">Time</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {entries.map((entry, index) => (
                <TableRow key={`${entry.created_at}-${index}`} title={entry.ids.join("\n")}>
                  <TableCell>
                    <span className="flex items-center gap-2">
                      {entry.text}
                      {entry.is_agentic && <Badge variant="secondary">agent</Badge>}
                    </span>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {formatEntryTime(entry.created_at)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {Number(totalCount).toLocaleString()} {Number(totalCount) === 1 ? "entry" : "entries"}
        </p>
        <Pagination className="mx-0 w-auto justify-end">
          <PaginationContent>
            <PaginationItem>
              <PaginationPrevious
                aria-disabled={current === 1}
                className={current === 1 ? "pointer-events-none opacity-50" : undefined}
                onClick={() => {
                  if (current > 1) {
                    onPageChange(current - 1);
                  }
                }}
              />
            </PaginationItem>
            {pageWindow(current, totalPages).map((item) =>
              item === "…" ? (
                <PaginationItem key={`ellipsis-${item}`}>
                  <span className="px-2 text-muted-foreground">…</span>
                </PaginationItem>
              ) : (
                <PaginationItem key={item}>
                  <PaginationLink
                    href="#"
                    isActive={item === current}
                    onClick={(event) => {
                      event.preventDefault();
                      onPageChange(item);
                    }}
                  >
                    {item}
                  </PaginationLink>
                </PaginationItem>
              ),
            )}
            <PaginationItem>
              <PaginationNext
                aria-disabled={current === totalPages}
                className={current === totalPages ? "pointer-events-none opacity-50" : undefined}
                onClick={() => {
                  if (current < totalPages) {
                    onPageChange(current + 1);
                  }
                }}
              />
            </PaginationItem>
          </PaginationContent>
        </Pagination>
      </div>
    </>
  );
}

/**
 * Compact page window: first, last, current ±1, ellipses for the gaps.
 * Input: current page and total page count. Output: page numbers and "…" markers.
 */
function pageWindow(current: number, total: number): (number | "…")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, total, current, current - 1, current + 1]);
  const sorted = [...pages].filter((page) => page >= 1 && page <= total).sort((a, b) => a - b);
  const windowed: (number | "…")[] = [];
  let previous = 0;
  for (const page of sorted) {
    if (previous && page - previous > 1) {
      windowed.push("…");
    }
    windowed.push(page);
    previous = page;
  }
  return windowed;
}

/**
 * Human timestamp: local date plus 12-hour local time (the default), e.g.
 * "Dec 19, 2026, 02:40 PM". Switching to 24-hour is a later UI phase.
 */
function formatEntryTime(iso: string): string {
  if (!iso) {
    return "Unknown";
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "Unknown";
  }
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}
