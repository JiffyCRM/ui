"use client";

import { ArrowUpDown } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

interface RoleOrderSaveBarProps {
  saving: boolean;
  onSave: () => void;
  onDiscard: () => void;
}

/**
 * Floating save/discard bar shown while the role order has unsaved
 * changes. Saving persists the hierarchy via ReorderRoles; discarding
 * restores the server order.
 */
export function RoleOrderSaveBar({ saving, onSave, onDiscard }: RoleOrderSaveBarProps) {
  return (
    <Card
      size="sm"
      className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 shadow-lg animate-in fade-in slide-in-from-bottom-2"
      role="region"
      aria-label="Unsaved role order changes"
    >
      <CardContent className="flex items-center gap-3 whitespace-nowrap">
        <span className="flex items-center gap-2 text-sm font-medium">
          <ArrowUpDown className="size-4 text-muted-foreground" />
          Unsaved role order
        </span>
        <Button variant="outline" size="sm" onClick={onDiscard} disabled={saving}>
          Discard
        </Button>
        <Button size="sm" onClick={onSave} disabled={saving}>
          {saving ? "Saving…" : "Save order"}
        </Button>
      </CardContent>
    </Card>
  );
}
