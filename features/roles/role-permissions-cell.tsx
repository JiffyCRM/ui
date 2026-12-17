"use client";

import { useMemo } from "react";
import { ChevronDown } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  groupPermissions,
  permissionShortLabel,
  type PermissionCatalogueEntry,
} from "@/lib/permissions";

interface RolePermissionsCellProps {
  roleName: string;
  permissions: string[];
  /** Catalogue entries used to resolve permission descriptions. */
  catalogue: PermissionCatalogueEntry[] | null;
}

/** Roles with at most this many permissions list them directly as badges. */
const INLINE_BADGE_LIMIT = 4;

/**
 * Compact permissions summary for the roles table. Small roles list their
 * permissions as readable badges; larger roles collapse to one chip per
 * category (e.g. "Email · 8") that opens a popover with the full grouped
 * list and descriptions — so row height stays flat as the catalogue grows.
 */
export function RolePermissionsCell({
  roleName,
  permissions,
  catalogue,
}: RolePermissionsCellProps) {
  const descriptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const entry of catalogue ?? []) {
      map.set(entry.code, entry.description);
    }
    return map;
  }, [catalogue]);

  if (permissions.includes("*")) {
    // The Owner badge beside the role name already says this; avoid a
    // second competing badge in the permissions column.
    return <span className="text-sm font-medium text-foreground/80">All permissions</span>;
  }

  if (permissions.length === 0) {
    return <span className="text-sm text-muted-foreground">None</span>;
  }

  const entries = permissions.map((code) => ({
    code,
    description: descriptions.get(code) ?? "",
  }));

  if (permissions.length <= INLINE_BADGE_LIMIT) {
    return (
      <div className="flex flex-wrap gap-1">
        {entries.map((entry) => (
          <Badge
            key={entry.code}
            variant="outline"
            title={entry.description.trim() || entry.code}
          >
            {permissionShortLabel(entry)}
          </Badge>
        ))}
      </div>
    );
  }

  const groups = groupPermissions(entries);

  return (
    <Popover>
      <PopoverTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            aria-label={`View all ${permissions.length} permissions for ${roleName}`}
            className="h-auto flex-wrap justify-start gap-1.5 px-2 py-1.5 whitespace-normal hover:bg-muted/60"
          />
        }
      >
        {groups.map((group) => (
          <Badge key={group.key} variant="secondary">
            {group.label} · {group.permissions.length}
          </Badge>
        ))}
        <span className="text-xs text-muted-foreground">
          {permissions.length} total
        </span>
        <ChevronDown className="size-3.5 text-muted-foreground" />
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[min(28rem,calc(100vw-2rem))] gap-0 p-0"
      >
        <PopoverHeader className="border-b px-4 py-3">
          <PopoverTitle>{roleName} permissions</PopoverTitle>
          <PopoverDescription>
            {permissions.length} permission{permissions.length === 1 ? "" : "s"}{" "}
            across {groups.length} categor{groups.length === 1 ? "y" : "ies"}
          </PopoverDescription>
        </PopoverHeader>
        <ScrollArea className="h-[min(26rem,55vh)]">
          <div className="space-y-4 p-3">
            {groups.map((group) => (
              <section key={group.key} aria-label={group.label}>
                <div className="flex items-center justify-between gap-2 px-2 pb-1.5">
                  <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {group.label}
                  </h4>
                  <span className="text-xs text-muted-foreground">
                    {group.permissions.length}
                  </span>
                </div>
                <div className="space-y-0.5">
                  {group.permissions.map((entry) => (
                    <div key={entry.code} className="rounded-md px-2 py-1.5">
                      <p className="text-sm leading-snug font-medium">
                        {permissionShortLabel(entry)}
                      </p>
                      {entry.description.trim() && (
                        <p className="text-xs leading-snug text-muted-foreground">
                          {entry.description}
                        </p>
                      )}
                      <p className="font-mono text-[11px] leading-snug text-muted-foreground">
                        {entry.code}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
