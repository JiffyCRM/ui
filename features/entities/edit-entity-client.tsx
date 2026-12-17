"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, Database } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Skeleton } from "@/components/ui/skeleton";

import { EntityForm } from "./entity-form";
import type { FormEntity } from "./entity-types";

interface EditEntityClientProps {
  organizationId: string;
  /** Entity slug from the route; names are immutable. */
  entityName: string;
}

/**
 * Resolves the entity from its slug and hands it to the shared form. The
 * entities list endpoint is the only read path, so the full list is fetched
 * and filtered client-side (same pattern as the organization detail page).
 */
export function EditEntityClient({ organizationId, entityName }: EditEntityClientProps) {
  const [state, setState] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [entity, setEntity] = useState<FormEntity | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(`/api/organizations/${organizationId}/entities`);
        if (!response.ok) {
          if (!cancelled) {
            setState("error");
          }
          return;
        }
        const data = await response.json();
        const found =
          (data.entities || []).find(
            (candidate: FormEntity) => candidate.name === entityName,
          ) ?? null;
        if (cancelled) {
          return;
        }
        if (!found) {
          setState("not-found");
          return;
        }
        setEntity(found);
        setState("ready");
      } catch {
        if (!cancelled) {
          setState("error");
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId, entityName]);

  const backHref = `/organizations/${organizationId}/entities`;

  if (state === "loading") {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-48 w-full rounded-xl" />
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (state === "not-found" || state === "error") {
    return (
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={backHref} className="-ml-2" />}
        >
          <ChevronLeft className="size-4" />
          Back to entities
        </Button>
        <Empty className="mt-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Database />
            </EmptyMedia>
            <EmptyTitle>
              {state === "not-found" ? "Entity not found" : "Couldn't load the entity"}
            </EmptyTitle>
            <EmptyDescription>
              {state === "not-found"
                ? `No entity named "${entityName}" exists in this organization. It may have been deleted.`
                : "Something went wrong while loading this entity. Check that the entity service is running, then try again."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" nativeButton={false} render={<Link href={backHref} />}>
              Back to entities
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return <EntityForm organizationId={organizationId} entity={entity} />;
}