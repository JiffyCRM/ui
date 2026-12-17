import { redirect } from "next/navigation";

import { ToastProvider, Toaster } from "@/components/ui/toast";

import { OverviewSection } from "@/features/organization/overview-section";

export const metadata = {
  title: "Organization Details | JiffyCRM",
};

// Legacy query-param sections from the single-page org client; keep old
// bookmarks working by redirecting them to their routes.
const LEGACY_SECTION_ROUTES: Record<string, string> = {
  members: "members",
  roles: "roles",
  invitations: "invitations",
  entities: "entities",
  settings: "settings",
};

export default async function OrganizationDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const section = typeof query.section === "string" ? query.section : null;
  if (section && LEGACY_SECTION_ROUTES[section]) {
    redirect(`/organizations/${id}/${LEGACY_SECTION_ROUTES[section]}`);
  }

  return (
    <ToastProvider>
      <OverviewSection organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}