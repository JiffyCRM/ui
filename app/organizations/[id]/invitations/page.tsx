import { ToastProvider, Toaster } from "@/components/ui/toast";

import { InvitationsSection } from "@/features/invitations/invitations-section";

export const metadata = {
  title: "Invitations | JiffyCRM",
};

export default async function InvitationsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <InvitationsSection organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}