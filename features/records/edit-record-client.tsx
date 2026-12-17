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

import { RecordForm } from "./record-form";
import type { RecordEntity } from "./record-types";

interface EditRecordClientProps {
  organizationId: string;
  /** Entity slug from the route; the entity's fields drive the form. */
  entityName: string;
  recordId: string;
}

type LoadedRecord = { id: string; data: Record<string, unknown> };

/**
 * Resolves the entity and the record, then hands both to the shared record
 * form in edit mode. The record is fetched without stripping sensitive
 * values so an owner's edit round-trips every field.
 */
export function EditRecordClient({
  organizationId,
  entityName,
  recordId,
}: EditRecordClientProps) {
  const [state, setState] = useState<"loading" | "ready" | "not-found" | "error">("loading");
  const [entity, setEntity] = useState<RecordEntity | null>(null);
  const [record, setRecord] = useState<LoadedRecord | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const entityResponse = await fetch(
          `/api/organizations/${organizationId}/entities`,
        );
        if (!entityResponse.ok) {
          if (!cancelled) {
            setState("error");
          }
          return;
        }
        const entityData = await entityResponse.json();
        const foundEntity =
          (entityData.entities || []).find(
            (candidate: RecordEntity) => candidate.name === entityName,
          ) ?? null;
        if (cancelled) {
          return;
        }
        if (!foundEntity) {
          setState("not-found");
          return;
        }

        const recordResponse = await fetch(
          `/api/organizations/${organizationId}/entities/${foundEntity.id}/records/${recordId}`,
        );
        if (recordResponse.status === 404) {
          if (!cancelled) {
            setState("not-found");
          }
          return;
        }
        if (!recordResponse.ok) {
          if (!cancelled) {
            setState("error");
          }
          return;
        }
        const recordData = await recordResponse.json();
        if (cancelled) {
          return;
        }
        setEntity(foundEntity);
        setRecord({
          id: recordData.record.id,
          data: recordData.record.data ?? {},
        });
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
  }, [organizationId, entityName, recordId]);

  const backHref = `/organizations/${organizationId}/entities?entity=${entityName}`;

  if (state === "loading") {
    return (
      <div className="mx-auto w-full max-w-5xl space-y-6 p-4 sm:p-6">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
    );
  }

  if (state === "not-found" || state === "error" || !entity || !record) {
    return (
      <div className="mx-auto w-full max-w-5xl p-4 sm:p-6">
        <Button
          variant="ghost"
          size="sm"
          nativeButton={false}
          render={<Link href={backHref} className="-ml-2" />}
        >
          <ChevronLeft className="size-4" />
          Back to {entityName}
        </Button>
        <Empty className="mt-6">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Database />
            </EmptyMedia>
            <EmptyTitle>
              {state === "not-found" ? "Record not found" : "Couldn't load the record"}
            </EmptyTitle>
            <EmptyDescription>
              {state === "not-found"
                ? "This record no longer exists — it may have been deleted."
                : "Something went wrong while loading this record. Check that the record service is running, then try again."}
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button variant="outline" nativeButton={false} render={<Link href={backHref} />}>
              Back to {entityName}
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <RecordForm organizationId={organizationId} entity={entity} record={record} />
  );
}