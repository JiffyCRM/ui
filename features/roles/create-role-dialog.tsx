"use client";

import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { PermissionCatalogueEntry } from "@/lib/permissions";
import { PermissionPicker } from "./permission-picker";

interface CreateRoleDialogProps {
  open: boolean;
  /** Called when the dialog requests close/open; ignored while creating. */
  onOpenChange: (open: boolean) => void;
  name: string;
  onNameChange: (name: string) => void;
  /** Canonical name of an existing role colliding with `name`, if any. */
  nameTakenBy: string | null;
  /** Duplicate-name error reported by the server on a previous submit. */
  nameServerError: string | null;
  selectedPermissions: string[];
  onTogglePermission: (code: string, checked: boolean) => void;
  onSetGroupPermissions: (codes: string[], select: boolean) => void;
  /** Permission catalogue entries, or null while not yet loaded. */
  catalogue: PermissionCatalogueEntry[] | null;
  /** Caller's effective codes; null when unknown (everything grantable). */
  effectivePermissions: string[] | null;
  catalogueLoading: boolean;
  catalogueError: string | null;
  onRetryCatalogue: () => void;
  /** Whether every grantable permission is currently selected. */
  administratorPresetActive: boolean;
  onToggleAdministratorPreset: () => void;
  creating: boolean;
  onSubmit: (event: React.FormEvent) => void;
}

/**
 * Create-role dialog: name + the shared permission picker. Built entirely
 * from shadcn (`@/components/ui/*`) primitives.
 */
export function CreateRoleDialog({
  open,
  onOpenChange,
  name,
  onNameChange,
  nameTakenBy,
  nameServerError,
  selectedPermissions,
  onTogglePermission,
  onSetGroupPermissions,
  catalogue,
  effectivePermissions,
  catalogueLoading,
  catalogueError,
  onRetryCatalogue,
  administratorPresetActive,
  onToggleAdministratorPreset,
  creating,
  onSubmit,
}: CreateRoleDialogProps) {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && creating) {
      return;
    }
    onOpenChange(nextOpen);
  };

  const nameError =
    nameServerError ??
    (nameTakenBy
      ? `A role named "${nameTakenBy}" already exists. Choose a different name.`
      : null);

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="p-6 sm:max-w-4xl">
        <DialogHeader>
          <DialogTitle>Create role</DialogTitle>
          <DialogDescription>
            Name the role and choose what its members can do. You can only
            grant permissions you hold yourself.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="new-role-name">Name</FieldLabel>
              <Input
                id="new-role-name"
                placeholder="e.g. Support"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                required
                disabled={creating}
                aria-invalid={nameError !== null}
                aria-describedby={nameError ? "new-role-name-error" : undefined}
              />
              {nameError && (
                <FieldError id="new-role-name-error">{nameError}</FieldError>
              )}
            </Field>

            <PermissionPicker
              idPrefix="new-role-perm"
              selectedPermissions={selectedPermissions}
              onTogglePermission={onTogglePermission}
              onSetGroupPermissions={onSetGroupPermissions}
              catalogue={catalogue}
              effectivePermissions={effectivePermissions}
              catalogueLoading={catalogueLoading}
              catalogueError={catalogueError}
              onRetryCatalogue={onRetryCatalogue}
              administratorPresetActive={administratorPresetActive}
              onToggleAdministratorPreset={onToggleAdministratorPreset}
              busy={creating}
            />
          </FieldGroup>
          <DialogFooter className="mt-4 -mx-6 -mb-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={creating}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                creating || catalogueLoading || !name.trim() || nameError !== null
              }
            >
              <Plus className="size-4" />
              {creating ? "Creating…" : "Create role"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
