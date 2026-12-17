import { ToastProvider, Toaster } from "@/components/ui/toast";

import { NewRecordClient } from "@/features/records/new-record-client";

export const metadata = {
  title: "New record | JiffyCRM",
};

export default async function NewRecordPage({
  params,
}: {
  params: Promise<{ id: string; name: string }>;
}) {
  const { id, name } = await params;

  return (
    <ToastProvider>
      <NewRecordClient organizationId={id} entityName={name} />
      <Toaster />
    </ToastProvider>
  );
}
