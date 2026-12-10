import { Suspense } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastProvider, Toaster } from "@/components/ui/toast";

import { UserProfileClient } from "./user-profile-client";

export const metadata = {
  title: "Profile | JiffyCRM",
};

export default function UserProfilePage() {
  return (
    <ToastProvider>
      <main className="min-h-screen bg-background px-4 py-10">
        <div className="mx-auto w-full max-w-4xl">
          <Suspense fallback={<UserProfileSkeleton />}>
            <UserProfileClient />
          </Suspense>
        </div>
        <Toaster />
      </main>
    </ToastProvider>
  );
}

function UserProfileSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-7 w-40" />
      <Card>
        <CardHeader className="space-y-2">
          <Skeleton className="h-12 w-12 rounded-full" />
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-4 w-full max-w-md" />
        </CardHeader>
        <CardContent className="space-y-4">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-9 w-28" />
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
  );
}