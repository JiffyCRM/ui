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
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface InviteDialogProps {
  open: boolean;
  allRoles: { role_id: string; name: string }[];
  inviteEmail: string;
  inviteRoleIds: string[];
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onEmailChange: (email: string) => void;
  onRoleToggle: (roleId: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function InviteDialog({
  open,
  allRoles,
  inviteEmail,
  inviteRoleIds,
  saving,
  onOpenChange,
  onEmailChange,
  onRoleToggle,
  onSubmit,
}: InviteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Invite Member</DialogTitle>
          <DialogDescription>Send an invitation to join this organization</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="invite-email">Email</FieldLabel>
              <Input
                id="invite-email"
                type="email"
                placeholder="member@example.com"
                value={inviteEmail}
                onChange={(e) => onEmailChange(e.target.value)}
                required
              />
            </Field>
            <Field>
              <FieldLabel>Roles</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {allRoles.map((role) => (
                  <div key={role.role_id} className="flex items-center gap-2">
                    <Checkbox
                      id={`invite-role-${role.role_id}`}
                      checked={inviteRoleIds.includes(role.role_id)}
                      onCheckedChange={() => onRoleToggle(role.role_id)}
                    />
                    <Label htmlFor={`invite-role-${role.role_id}`}>{role.name}</Label>
                  </div>
                ))}
              </div>
            </Field>
          </FieldGroup>
          <DialogFooter className="mt-4">
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !inviteEmail.trim()}>
              <Plus className="size-4" />
              Send Invitation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
