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
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useToastManager } from "@/components/ui/toast";

interface CreateEntityDialogProps {
  open: boolean;
  name: string;
  displayName: string;
  saving: boolean;
  onOpenChange: (open: boolean) => void;
  onNameChange: (name: string) => void;
  onDisplayNameChange: (name: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

export function CreateEntityDialog({
  open,
  name,
  displayName,
  saving,
  onOpenChange,
  onNameChange,
  onDisplayNameChange,
  onSubmit,
}: CreateEntityDialogProps) {
  const { add } = useToastManager();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Create entity</DialogTitle>
          <DialogDescription>Entity creation is coming soon — this panel is a placeholder.</DialogDescription>
        </DialogHeader>
        <form onSubmit={(e) => {
          e.preventDefault();
          onSubmit();
          onOpenChange(false);
          onNameChange("");
          onDisplayNameChange("");
          add({
            title: "Coming soon",
            description: "Entity creation is not available yet — this panel is a placeholder.",
            type: "info",
          });
        }}>
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="new-entity-name">Name (slug)</FieldLabel>
              <Input
                id="new-entity-name"
                placeholder="e.g. invoice"
                value={name}
                onChange={(e) =>
                  onNameChange(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                }
                required
              />
              <FieldDescription>Lowercase letters, digits, and underscores. Unique per organization.</FieldDescription>
            </Field>
            <Field>
              <FieldLabel htmlFor="new-entity-display-name">Display name (optional)</FieldLabel>
              <Input
                id="new-entity-display-name"
                placeholder="Invoice"
                value={displayName}
                onChange={(e) => onDisplayNameChange(e.target.value)}
              />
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
            <Button type="submit" disabled={saving}>
              <Plus className="size-4" />
              Create entity
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
