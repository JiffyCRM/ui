"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import { useToastManager } from "@/components/ui/toast";
import { Skeleton } from "@/components/ui/skeleton";
import { DeleteEntityDialog } from "./delete-entity-dialog";
import { EntitiesView, type EntityWithFields } from "./entities-view";

/**
 * The entities section of the organization page. Owns the entity list and
 * its permission flags, the URL-driven selected entity and view mode, and
 * the delete confirmation — the detail client just mounts this.
 */
export function EntitiesSection({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const { add } = useToastManager();
  const searchParams = useSearchParams();

  const entityParam = searchParams.get("entity");
  const entityView: "fields" | "records" =
    searchParams.get("view") === "fields" ? "fields" : "records";

  const [entities, setEntities] = useState<EntityWithFields[]>([]);
  const [loading, setLoading] = useState(true);
  const [canDeleteEntities, setCanDeleteEntities] = useState(false);
  const [canUpdateEntities, setCanUpdateEntities] = useState(false);
  const [canCreateRecords, setCanCreateRecords] = useState(false);
  const [deleteEntityTarget, setDeleteEntityTarget] = useState<EntityWithFields | null>(null);
  const [deletingEntity, setDeletingEntity] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch(`/api/organizations/${organizationId}/entities`);
        if (!response.ok) {
          return;
        }
        const data = await response.json();
        if (cancelled) {
          return;
        }
        setEntities(data.entities || []);
        setCanDeleteEntities(Boolean(data.canDeleteEntities));
        setCanUpdateEntities(Boolean(data.canUpdateEntities));
        setCanCreateRecords(Boolean(data.canCreateRecords));
      } catch {
        // The empty state covers a failed load.
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [organizationId]);

  async function handleDeleteEntity() {
    const target = deleteEntityTarget;
    if (!target || deletingEntity) {
      return;
    }
    setDeletingEntity(true);
    try {
      const response = await fetch(
        `/api/organizations/${organizationId}/entities/${target.id}`,
        { method: "DELETE" },
      );
      const data = await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(data?.details || data?.error || "Failed to delete entity");
      }
      setEntities((current) => current.filter((entity) => entity.id !== target.id));
      setDeleteEntityTarget(null);
      window.dispatchEvent(
        new CustomEvent("jiffycrm:entities-changed", {
          detail: { organizationId },
        }),
      );
      add({
        title: "Success",
        description: `Entity "${target.display_name}" deleted`,
        type: "success",
      });
    } catch (err) {
      add({
        title: "Error",
        description: err instanceof Error ? err.message : "Failed to delete entity",
        type: "error",
      });
    } finally {
      setDeletingEntity(false);
    }
  }

  const selectedEntity =
    entities.find((entity) => entity.name === entityParam) ?? null;

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full rounded-xl" />
          <Skeleton className="h-40 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <>
      <EntitiesView
        entities={entities}
        selectedEntity={selectedEntity}
        entityView={entityView}
        organizationId={organizationId}
        onCreateEntity={() => router.push(`/organizations/${organizationId}/entities/new`)}
        canDeleteEntities={canDeleteEntities}
        onDeleteEntity={(entity) => setDeleteEntityTarget(entity)}
        canUpdateEntities={canUpdateEntities}
        onEditEntity={(entity) =>
          router.push(`/organizations/${organizationId}/entities/${entity.name}/edit`)
        }
        canCreateRecords={canCreateRecords}
      />

      <DeleteEntityDialog
        open={deleteEntityTarget !== null}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteEntityTarget(null);
          }
        }}
        entity={deleteEntityTarget}
        deleting={deletingEntity}
        onDelete={() => void handleDeleteEntity()}
      />
    </>
  );
}