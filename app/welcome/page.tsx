import { Suspense } from "react";

import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ToastProvider, Toaster } from "@/components/ui/toast";

import { WelcomeClient } from "./welcome-client";

export const metadata = {
  title: "Set up your account | JiffyCRM",
};

export default function WelcomePage() {
  return (
    <ToastProvider>
      <div className="flex min-h-[calc(100svh-3rem)] items-center justify-center p-4">
        <Suspense fallback={<WelcomeSkeleton />}>
          <WelcomeClient />
        </Suspense>
      </div>
      <Toaster />
    </ToastProvider>
  );
}

function WelcomeSkeleton() {
  return (
    <Card className="w-full max-w-md">
      <CardHeader className="space-y-2">
        <Skeleton className="h-12 w-12 rounded-full" />
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full max-w-sm" />
      </CardHeader>
      <CardContent className="space-y-4">
        <Skeleton className="h-20 w-full" />
      </CardContent>
    </Card>
  );
}
