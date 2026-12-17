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

interface DeleteRecordDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Human-readable identity for the record, e.g. its first field value. */
  recordLabel: string | null;
  deleting: boolean;
  onDelete: () => void;
}

/**
 * Confirmation dialog for deleting a record. Records have no name, so the
 * caller passes a short identifying label (first field value).
 */
export function DeleteRecordDialog({
  open,
  onOpenChange,
  recordLabel,
  deleting,
  onDelete,
}: DeleteRecordDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete record</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete this record
            {recordLabel ? (
              <>
                {" — "}
                <b>{recordLabel}</b>
              </>
            ) : null}
            ? This cannot be undone.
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
            {deleting ? "Deleting…" : "Delete record"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}