import { ToastProvider, Toaster } from "@/components/ui/toast";

import { SettingsSection } from "@/features/organization/settings-section";

export const metadata = {
  title: "Settings | JiffyCRM",
};

export default async function SettingsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <SettingsSection organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}