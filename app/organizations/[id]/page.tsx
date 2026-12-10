import { Suspense } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastProvider, Toaster } from "@/components/ui/toast";

import { OrganizationDetailClient } from "./organization-detail-client";

export const metadata = {
  title: "Organization Details | JiffyCRM",
};

export default async function OrganizationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  return (
    <ToastProvider>
      <Suspense fallback={<OrganizationDetailSkeleton />}>
        <OrganizationDetailClient organizationId={id} />
      </Suspense>
      <Toaster />
    </ToastProvider>
  );
}

function OrganizationDetailSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-60" />
      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full max-w-md" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-9 w-28" />
        </CardContent>
      </Card>
      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-32" />
          </CardHeader>
          <CardContent className="space-y-4">
            <Skeleton className="h-20 w-full" />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}