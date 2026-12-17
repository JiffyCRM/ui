import { ToastProvider, Toaster } from "@/components/ui/toast";

import { RolesSection } from "@/features/roles/roles-section";

export const metadata = {
  title: "Roles | JiffyCRM",
};

export default async function RolesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <RolesSection organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}