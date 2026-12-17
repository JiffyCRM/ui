import { ToastProvider, Toaster } from "@/components/ui/toast";

import { EditRecordClient } from "@/features/records/edit-record-client";

export const metadata = {
  title: "Edit record | JiffyCRM",
};

export default async function EditRecordPage({
  params,
}: {
  params: Promise<{ id: string; name: string; recordId: string }>;
}) {
  const { id, name, recordId } = await params;

  return (
    <ToastProvider>
      <EditRecordClient organizationId={id} entityName={name} recordId={recordId} />
      <Toaster />
    </ToastProvider>
  );
}