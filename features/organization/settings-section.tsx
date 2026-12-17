"use client";

import { OrgHeader } from "./org-header";
import { OrganizationSettings } from "./organization-settings";
import { useOrganization } from "./use-organization";

interface SettingsSectionProps {
  organizationId: string;
}

/** The organization settings page. */
export function SettingsSection({ organizationId }: SettingsSectionProps) {
  const { organization, loading, error } = useOrganization(organizationId);

  if (loading) {
    return null; // OrgHeader renders its own skeleton while loading.
  }

  return (
    <>
      <OrgHeader organization={organization} loading={loading} error={error} />
      <OrganizationSettings organization={organization} />
    </>
  );
}