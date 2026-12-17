"use client";

import { AlertCircle, ChevronLeft } from "lucide-react";
import { useRouter } from "next/navigation";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Organization } from "./org-types";

interface OrgHeaderProps {
  organization: Organization | null;
  loading: boolean;
  error: string | null;
}

/** Shared page header for every organization page: back button, name, slug
 *  and status, plus the load error when the organization is unavailable. */
export function OrgHeader({ organization, loading, error }: OrgHeaderProps) {
  const router = useRouter();

  if (loading) {
    return (
      <div className="flex items-center gap-4">
        <Skeleton className="size-8 rounded-md" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-60" />
          <Skeleton className="h-4 w-40" />
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          size="icon"
          onClick={() => router.push("/organizations")}
          aria-label="Back to organizations"
        >
          <ChevronLeft className="size-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-semibold">{organization?.name}</h1>
          <p className="text-sm text-muted-foreground">
            {organization?.slug ? `@${organization.slug}` : "No slug"} •{" "}
            {organization?.status}
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t load organization</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </>
  );
}