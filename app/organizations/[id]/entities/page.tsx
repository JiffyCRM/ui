import { Suspense } from "react";

import { ToastProvider, Toaster } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";

import { EntitiesSection } from "@/features/entities/entities-section";

export const metadata = {
  title: "Entities | JiffyCRM",
};

export default async function EntitiesPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <ToastProvider>
      <Suspense
        fallback={
          <div className="space-y-4">
            <Skeleton className="h-7 w-60" />
            <div className="grid gap-4 md:grid-cols-2">
              <Skeleton className="h-40 w-full rounded-xl" />
              <Skeleton className="h-40 w-full rounded-xl" />
            </div>
          </div>
        }
      >
        <EntitiesSection organizationId={id} />
      </Suspense>
      <Toaster />
    </ToastProvider>
  );
}