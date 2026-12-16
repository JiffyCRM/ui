"use client";

import { Trash2 } from "lucide-react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { buttonVariants } from "@/components/ui/button";

interface DeleteEntityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  entity: { display_name: string; name: string } | null;
  deleting: boolean;
  onDelete: () => void;
}

/**
 * Confirmation dialog for deleting an entity definition. Shows the entity
 * name, warns that its fields go with it, and that the action cannot be
 * undone.
 */
export function DeleteEntityDialog({
  open,
  onOpenChange,
  entity,
  deleting,
  onDelete,
}: DeleteEntityDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete entity</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete the entity{" "}
            <b>{entity?.display_name}</b>? Its fields will be deleted too,
            and fields referencing it will lose that reference. This cannot
            be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={deleting}>
            Cancel
          </AlertDialogCancel>
          <AlertDialogAction
            onClick={onDelete}
            disabled={deleting}
            className={buttonVariants({ variant: "destructive" })}
          >
            <Trash2 className="size-4" />
            {deleting ? "Deleting…" : "Delete entity"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}