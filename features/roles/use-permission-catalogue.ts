import { useCallback, useEffect, useRef, useState } from "react";

import type { PermissionCatalogueEntry } from "@/lib/permissions";

/**
 * Permission catalogue + the caller's effective permissions. Loads once per
 * organization on mount (ref-based guard keeps the loader identity stable);
 * `loadPermissionCatalogue(true)` forces a reload for retries.
 */
export function usePermissionCatalogue(organizationId: string) {
  const [permissionCatalogue, setPermissionCatalogue] = useState<PermissionCatalogueEntry[] | null>(null);
  const [effectivePermissions, setEffectivePermissions] = useState<string[] | null>(null);
  const [catalogueLoading, setCatalogueLoading] = useState(false);
  const [catalogueError, setCatalogueError] = useState<string | null>(null);
  const loadedRef = useRef(false);
  const loadingRef = useRef(false);

  const loadPermissionCatalogue = useCallback(
    async (force = false) => {
      if (!force && (loadedRef.current || loadingRef.current)) {
        return;
      }
      loadingRef.current = true;
      setCatalogueLoading(true);
      setCatalogueError(null);
      try {
        const response = await fetch(`/api/organizations/${organizationId}/permissions`);
        const data = await response.json().catch(() => null);
        if (!response.ok) {
          throw new Error(data?.details || data?.error || "Failed to load permissions");
        }
        setPermissionCatalogue(data.permissions || []);
        setEffectivePermissions(
          Array.isArray(data.effectivePermissions) ? data.effectivePermissions : null,
        );
        loadedRef.current = true;
      } catch (err) {
        setCatalogueError(
          err instanceof Error ? err.message : "Failed to load permissions",
        );
      } finally {
        loadingRef.current = false;
        setCatalogueLoading(false);
      }
    },
    [organizationId],
  );

  useEffect(() => {
    loadedRef.current = false;
    void (async () => {
      await loadPermissionCatalogue();
    })();
  }, [organizationId, loadPermissionCatalogue]);

  return {
    permissionCatalogue,
    effectivePermissions,
    catalogueLoading,
    catalogueError,
    loadPermissionCatalogue,
  };
}