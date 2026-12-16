"use client";

import { useState } from "react";
import { AlertCircle, Search, Shield } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import {
  filterPermissionGroups,
  groupPermissions,
  permissionShortLabel,
  type PermissionCatalogueEntry,
} from "@/lib/permissions";

interface PermissionPickerProps {
  /** Unique prefix for checkbox ids within the owning dialog. */
  idPrefix: string;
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
  /** Disables all controls while a submit is in flight. */
  busy: boolean;
}

/**
 * Searchable, grouped permission picker shared by the create-role and
 * edit-role dialogs. Permissions the caller doesn't hold cannot be added,
 * but in edit mode one already on the role can still be removed.
 */
export function PermissionPicker({
  idPrefix,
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
  busy,
}: PermissionPickerProps) {
  const [permissionQuery, setPermissionQuery] = useState("");

  const isUnavailable = (code: string) =>
    effectivePermissions !== null && !effectivePermissions.includes(code);

  const grantableCodes = (catalogue ?? [])
    .filter((entry) => !isUnavailable(entry.code))
    .map((entry) => entry.code);
  const hasUnavailablePermissions = (catalogue ?? []).some((entry) =>
    isUnavailable(entry.code),
  );

  const visibleGroups = filterPermissionGroups(
    groupPermissions(catalogue ?? []),
    permissionQuery,
  );

  return (
    <Field>
      <div className="flex items-center justify-between gap-2">
        <FieldLabel>Permissions</FieldLabel>
        <Badge variant="secondary">{selectedPermissions.length} selected</Badge>
      </div>

      <Button
        type="button"
        variant="outline"
        aria-pressed={administratorPresetActive}
        disabled={busy || catalogueLoading || grantableCodes.length === 0}
        onClick={onToggleAdministratorPreset}
        className={
          "h-auto w-full justify-start gap-3 p-4 whitespace-normal " +
          (administratorPresetActive
            ? "border-primary bg-primary/5 hover:bg-primary/10"
            : "")
        }
      >
        <Shield className="size-5 shrink-0 text-primary" />
        <span className="flex min-w-0 flex-1 flex-col items-start gap-0.5 text-left">
          <span className="font-medium">Administrator</span>
          <span className="text-xs font-normal text-muted-foreground">
            {hasUnavailablePermissions
              ? "Selects every permission you can grant."
              : "Selects every permission in the catalogue."}
          </span>
        </span>
        {administratorPresetActive && <Badge>Active</Badge>}
      </Button>

      <InputGroup>
        <InputGroupAddon>
          <Search />
        </InputGroupAddon>
        <InputGroupInput
          placeholder="Search permissions…"
          aria-label="Search permissions"
          value={permissionQuery}
          onChange={(e) => setPermissionQuery(e.target.value)}
          disabled={busy}
        />
      </InputGroup>

      {hasUnavailablePermissions && (
        <FieldDescription>
          Permissions you don&apos;t hold yourself can&apos;t be added — a
          role can&apos;t grant more than its creator.
        </FieldDescription>
      )}

      {catalogueLoading ? (
        <div className="space-y-2" aria-label="Loading permissions">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-10 w-full" />
        </div>
      ) : catalogueError ? (
        <Alert variant="destructive">
          <AlertCircle />
          <AlertTitle>Couldn&apos;t load permissions</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center gap-2">
            <span>{catalogueError}</span>
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={onRetryCatalogue}
              disabled={busy}
            >
              Retry
            </Button>
          </AlertDescription>
        </Alert>
      ) : catalogue === null || catalogue.length === 0 ? (
        <FieldDescription>
          No permissions are available in the catalogue yet.
        </FieldDescription>
      ) : visibleGroups.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-6 text-center">
          <p className="text-sm text-muted-foreground">
            No permissions match “{permissionQuery.trim()}”.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setPermissionQuery("")}
          >
            Clear search
          </Button>
        </div>
      ) : (
        <ScrollArea className="h-[min(30rem,58vh)] rounded-lg border">
          <div className="space-y-5 p-3">
            {visibleGroups.map((group) => {
              const enabledCodes = group.permissions
                .filter((entry) => !isUnavailable(entry.code))
                .map((entry) => entry.code);
              const selectedInGroup = group.permissions.filter((entry) =>
                selectedPermissions.includes(entry.code),
              ).length;
              const allEnabledSelected =
                enabledCodes.length > 0 &&
                enabledCodes.every((code) => selectedPermissions.includes(code));

              return (
                <section key={group.key} aria-label={group.label}>
                  <div className="sticky top-0 z-10 -mx-3 flex items-center justify-between gap-2 bg-popover px-3 py-1.5">
                    <h4 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      {group.label}
                    </h4>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">
                        {selectedInGroup}/{group.permissions.length}
                      </span>
                      {enabledCodes.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          disabled={busy}
                          onClick={() =>
                            allEnabledSelected
                              ? onSetGroupPermissions(
                                  group.permissions.map((entry) => entry.code),
                                  false,
                                )
                              : onSetGroupPermissions(enabledCodes, true)
                          }
                        >
                          {allEnabledSelected ? "Clear" : "Select all"}
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="grid gap-x-3 sm:grid-cols-2">
                    {group.permissions.map((entry) => {
                      const unavailable = isUnavailable(entry.code);
                      const checked = selectedPermissions.includes(entry.code);
                      // Unheld permissions can be removed in edit mode but
                      // never newly added.
                      const toggleDisabled = busy || (unavailable && !checked);
                      return (
                        <div
                          key={entry.code}
                          title={
                            unavailable
                              ? checked
                                ? "You don't have this permission — it can only be removed"
                                : "You don't have this permission"
                              : undefined
                          }
                          className={
                            "flex items-start gap-3 rounded-md px-3 py-2.5 " +
                            (toggleDisabled
                              ? "opacity-50"
                              : "hover:bg-muted/60 " +
                                (checked ? "bg-primary/5" : ""))
                          }
                        >
                          <Checkbox
                            id={`${idPrefix}-${entry.code}`}
                            className="mt-0.5 size-5"
                            checked={checked}
                            disabled={toggleDisabled}
                            onCheckedChange={(nextChecked) => {
                              if (unavailable && nextChecked && !checked) {
                                return;
                              }
                              onTogglePermission(entry.code, Boolean(nextChecked));
                            }}
                          />
                          <Label
                            htmlFor={`${idPrefix}-${entry.code}`}
                            className={
                              "flex min-w-0 flex-col items-start gap-0.5 " +
                              (toggleDisabled ? "cursor-not-allowed" : "cursor-pointer")
                            }
                          >
                            <span className="text-sm leading-snug font-medium">
                              {permissionShortLabel(entry)}
                            </span>
                            {entry.description.trim() && (
                              <span className="text-xs leading-snug font-normal text-muted-foreground">
                                {entry.description}
                              </span>
                            )}
                            <span className="font-mono text-[11px] leading-snug font-normal text-muted-foreground">
                              {entry.code}
                            </span>
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </Field>
  );
}
