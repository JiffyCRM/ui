import { ToastProvider, Toaster } from "@/components/ui/toast";

import { LogsSection } from "@/features/logs/logs-section";

export const metadata = {
  title: "Logs | JiffyCRM",
};

export default async function LogsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <LogsSection organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}
