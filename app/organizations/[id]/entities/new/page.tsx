import { ToastProvider, Toaster } from "@/components/ui/toast";

import { EntityForm } from "@/features/entities/entity-form";

export const metadata = {
  title: "Create entity | JiffyCRM",
};

export default async function CreateEntityPage({
  params,
}: {
  params: Promise<{ id: string }>}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <EntityForm organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}