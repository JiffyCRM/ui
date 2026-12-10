import { Suspense } from "react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastProvider, Toaster } from "@/components/ui/toast";

import { OrganizationsContent } from "./organizations-content";

export const metadata = {
  title: "Organizations | JiffyCRM",
};

export default function OrganizationsPage() {
  return (
    <ToastProvider>
      <div className="mx-auto w-full max-w-6xl p-4">
        <Suspense fallback={<OrganizationsSkeleton />}>
          <OrganizationsContent />
        </Suspense>
      </div>
      <Toaster />
    </ToastProvider>
  );
}

function OrganizationsSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-40" />
      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-5 w-32" />
          <Skeleton className="h-4 w-full max-w-md" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-9 w-28" />
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-5 w-32" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
