"use client";

import { Trash2 } from "lucide-react";
import type { Role } from "@/lib/membership";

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

interface DeleteRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  role: Role | null;
  deleting: boolean;
  onDelete: () => void;
}

/**
 * Confirmation dialog for deleting a role. Shows the role name and warns
 * that the action cannot be undone.
 */
export function DeleteRoleDialog({
  open,
  onOpenChange,
  role,
  deleting,
  onDelete,
}: DeleteRoleDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete role</AlertDialogTitle>
          <AlertDialogDescription>
            Are you sure you want to delete the role <b>{role?.name}</b>?
            This cannot be undone, and any members with only this role will
            lose access to its permissions.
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
            {deleting ? "Deleting…" : "Delete role"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
