"use client";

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

interface KickDialogProps {
  open: boolean;
  memberName: string | null;
  kicking: boolean;
  onOpenChange: (open: boolean) => void;
  onKick: () => void;
}

export function KickDialog({
  open,
  memberName,
  kicking,
  onOpenChange,
  onKick,
}: KickDialogProps) {
  return (
    <AlertDialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen && !kicking) {
          onOpenChange(false);
        }
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Kick {memberName ?? "this member"}?</AlertDialogTitle>
          <AlertDialogDescription>
            They will be removed from this organization and lose access to its data.
            They can be invited again later.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={kicking}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={onKick}
            disabled={kicking}
            className={buttonVariants({ variant: "destructive" })}
          >
            {kicking ? "Kicking…" : "Kick member"}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
