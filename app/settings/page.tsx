import { Suspense } from "react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastProvider, Toaster } from "@/components/ui/toast";

import { SettingsClient } from "./settings-client";

export const metadata = {
  title: "Settings | JiffyCRM",
};

export default function SettingsPage() {
  return (
    <ToastProvider>
      <Suspense fallback={<SettingsSkeleton />}>
        <SettingsClient />
      </Suspense>
      <Toaster />
    </ToastProvider>
  );
}

function SettingsSkeleton() {
  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4">
      <Skeleton className="h-7 w-48" />
      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-12 w-12 rounded-full" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full max-w-md" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
        </CardContent>
      </Card>
    </div>
  );
}
