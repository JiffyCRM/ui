import { ToastProvider, Toaster } from "@/components/ui/toast";

import { MembersSection } from "@/features/members/members-section";

export const metadata = {
  title: "Members | JiffyCRM",
};

export default async function MembersPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <MembersSection organizationId={id} />
      <Toaster />
    </ToastProvider>
  );
}