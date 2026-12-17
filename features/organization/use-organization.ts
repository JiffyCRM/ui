import { useEffect, useState } from "react";

import type { Organization } from "./org-types";

/** Loads one organization; every org page header and the overview use it. */
export function useOrganization(organizationId: string) {
  const [organization, setOrganization] = useState<Organization | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      setLoading(true);
      setError(null);
      try {
        const response = await fetch(`/api/organizations/${organizationId}`);
        if (!response.ok) {
          throw new Error("not found");
        }
        const data = await response.json();
        if (!cancelled) {
          setOrganization(data);
        }
      } catch {
        if (!cancelled) {
          setError("Organization not found or you are not a member of it.");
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
  }, [organizationId]);

  return { organization, loading, error };
}