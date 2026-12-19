"use client";

import { useCallback, useEffect, useState } from "react";

import {
  buildLogFilters,
  LOG_PAGE_SIZE,
  type LogFilters,
  type LogsResponse,
} from "./log-types";

export type { AgenticFilter, LogFilters, LogSort } from "./log-types";

/**
 * Loads one page of audit entries from the logs BFF route. The page size is
 * fixed at LOG_PAGE_SIZE; re-fetches when any filter, page, or refresh changes.
 */
export function useLogs(organizationId: string, filters: LogFilters) {
  const [data, setData] = useState<LogsResponse>({
    entries: [],
    totalCount: 0,
    canReadLogs: false,
  });
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [refreshToken, setRefreshToken] = useState(0);

  const reload = useCallback(() => setRefreshToken((token) => token + 1), []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      try {
        const payload = buildLogFilters(filters);
        const params = new URLSearchParams();
        if (payload.length > 0) {
          params.set("filters", JSON.stringify(payload));
        }
        params.set("sort", filters.sort);
        params.set("limit", String(LOG_PAGE_SIZE));
        params.set("offset", String((page - 1) * LOG_PAGE_SIZE));

        const response = await fetch(
          `/api/organizations/${organizationId}/logs?${params.toString()}`,
        );
        if (!response.ok) {
          if (!cancelled) {
            setData({ entries: [], totalCount: 0, canReadLogs: false });
          }
          return;
        }
        const result = (await response.json()) as LogsResponse;
        if (!cancelled) {
          setData(result);
        }
      } catch {
        if (!cancelled) {
          setData({ entries: [], totalCount: 0, canReadLogs: false });
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // `filters` is state with a stable identity, so this re-fetches exactly
    // when a filter value, the page, or the refresh token changes.
  }, [organizationId, filters, page, refreshToken]);

  return {
    entries: data.entries,
    totalCount: data.totalCount,
    canReadLogs: data.canReadLogs,
    loading,
    page,
    setPage,
    reload,
    totalPages: Math.max(1, Math.ceil(data.totalCount / LOG_PAGE_SIZE)),
  };
}
