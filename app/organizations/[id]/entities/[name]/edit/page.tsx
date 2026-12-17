import { ToastProvider, Toaster } from "@/components/ui/toast";

import { EditEntityClient } from "@/features/entities/edit-entity-client";

export const metadata = {
  title: "Edit entity | JiffyCRM",
};

export default async function EditEntityPage({
  params,
}: {
  params: Promise<{ id: string; name: string }>}) {
  const { id, name } = await params;

  return (
    <ToastProvider>
      <EditEntityClient organizationId={id} entityName={name} />
      <Toaster />
    </ToastProvider>
  );
}