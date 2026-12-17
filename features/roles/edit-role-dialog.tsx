"use client";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import type { PermissionCatalogueEntry } from "@/lib/permissions";
import { PermissionPicker } from "./permission-picker";

interface EditRoleDialogProps {
  open: boolean;
  /** Called when the dialog requests close/open; ignored while saving. */
  onOpenChange: (open: boolean) => void;
  /** Display name of the role being edited (for copy); null when closed. */
  roleName: string | null;
  /** True for @everyone, whose name is fixed by the membership service. */
  nameLocked: boolean;
  name: string;
  onNameChange: (name: string) => void;
  /** Canonical name of another existing role colliding with `name`, if any. */
  nameTakenBy: string | null;
  /** Duplicate-name error reported by the server on a previous submit. */
  nameServerError: string | null;
  selectedPermissions: string[];
  onTogglePermission: (code: string, checked: boolean) => void;
  onSetGroupPermissions: (codes: string[], select: boolean) => void;
  catalogue: PermissionCatalogueEntry[] | null;
  effectivePermissions: string[] | null;
  catalogueLoading: boolean;
  catalogueError: string | null;
  onRetryCatalogue: () => void;
  administratorPresetActive: boolean;
  onToggleAdministratorPreset: () => void;
  /** True when name and permissions match the role's saved state. */
  unchanged: boolean;
  saving: boolean;
  onSubmit: (event: React.FormEvent) => void;
}

/**
 * Edit-role dialog: rename (unless @everyone) + the shared permission
 * picker. Saving replaces the role's permission set wholesale.
 */
export function EditRoleDialog({
  open,
  onOpenChange,
  roleName,
  nameLocked,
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
  unchanged,
  saving,
  onSubmit,
}: EditRoleDialogProps) {
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && saving) {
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
          <DialogTitle>Edit role{roleName ? `: ${roleName}` : ""}</DialogTitle>
          <DialogDescription>
            Changes apply immediately to every member with this role. You
            can only add permissions you hold yourself.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} noValidate>
          <FieldGroup>
            <Field data-invalid={nameError !== null || undefined}>
              <FieldLabel htmlFor="edit-role-name">Name</FieldLabel>
              <Input
                id="edit-role-name"
                placeholder="e.g. Support"
                value={name}
                onChange={(e) => onNameChange(e.target.value)}
                required={!nameLocked}
                disabled={saving || nameLocked}
                aria-invalid={nameError !== null}
                aria-describedby={nameError ? "edit-role-name-error" : undefined}
              />
              {nameLocked ? (
                <FieldDescription>
                  The @everyone role name can&apos;t be changed, but its
                  permissions can.
                </FieldDescription>
              ) : (
                nameError && (
                  <FieldError id="edit-role-name-error">{nameError}</FieldError>
                )
              )}
            </Field>

            <PermissionPicker
              idPrefix="edit-role-perm"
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
              busy={saving}
            />
          </FieldGroup>
          <DialogFooter className="mt-4 -mx-6 -mb-6">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={
                saving ||
                catalogueLoading ||
                unchanged ||
                (!nameLocked && !name.trim()) ||
                nameError !== null
              }
            >
              {saving ? "Saving…" : "Save changes"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
