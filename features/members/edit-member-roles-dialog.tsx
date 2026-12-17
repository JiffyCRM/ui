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
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { Role } from "@/features/organization/org-types";

interface EditMemberRolesDialogProps {
  open: boolean;
  memberName: string | null;
  allRoles: Role[];
  selectedRoleIds: string[];
  canAssignRoles: boolean;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onRoleToggle: (roleId: string) => void;
  onSave: () => void;
  onCancel: () => void;
}

export function EditMemberRolesDialog({
  open,
  memberName,
  allRoles,
  selectedRoleIds,
  canAssignRoles,
  saving,
  onOpenChange,
  onRoleToggle,
  onSave,
  onCancel,
}: EditMemberRolesDialogProps) {
  const assignableRoles = allRoles.filter((role) => !role.is_everyone);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="p-6 sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Edit roles</DialogTitle>
          <DialogDescription>
            Roles for {memberName ?? "this member"} in this organization.
          </DialogDescription>
        </DialogHeader>

        {allRoles.length === 0 ? (
          <p className="text-sm text-muted-foreground">No roles available.</p>
        ) : (
          <div className="space-y-2 overflow-y-auto max-h-64 pb-2">
            {assignableRoles.map((role) => (
              <div
                key={role.role_id}
                className={`flex items-center gap-3 px-3 py-2 rounded-lg border ${selectedRoleIds.includes(role.role_id) ? "bg-muted border-muted-foreground" : "border-transparent hover:border-input"}`}
              >
                <Checkbox
                  id={`edit-role-${role.role_id}`}
                  checked={selectedRoleIds.includes(role.role_id)}
                  disabled={!canAssignRoles}
                  onCheckedChange={() => onRoleToggle(role.role_id)}
                />
                <Label htmlFor={`edit-role-${role.role_id}`} className="text-sm font-medium cursor-pointer select-none">
                  {role.name}
                </Label>
              </div>
            ))}
          </div>
        )}

        {!canAssignRoles && (
          <p className="text-sm text-muted-foreground">
            You don&apos;t have permission to assign roles in this organization.
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={onCancel}
          >
            Cancel
          </Button>
          <Button onClick={onSave} disabled={saving || !canAssignRoles}>
            {saving ? "Saving…" : "Save roles"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
