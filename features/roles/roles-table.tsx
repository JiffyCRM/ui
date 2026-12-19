"use client";

import { Plus, ChevronUp, ChevronDown, GripVertical, Pencil, Trash2, KeyRound } from "lucide-react";
import type { DropPlacement } from "@/lib/role-order";

import { Button } from "@/components/ui/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { PermissionCatalogueEntry } from "@/lib/permissions";
import { RolePermissionsCell } from "./role-permissions-cell";

interface Role {
  role_id: string;
  organization_id: string;
  name: string;
  position: number;
  is_everyone: boolean;
  is_default: boolean;
  color: string;
  hoist: boolean;
  mentionable: boolean;
  permissions: string[];
  created_at: string;
  updated_at: string;
}

interface RolesTableProps {
  roles: Role[];
  displayedRoles: Role[];
  canManageRoles: boolean;
  isRoleMovable: (role: Role) => boolean;
  isRoleEditable: (role: Role) => boolean;
  showActionsColumn: boolean;
  showReorderColumn: boolean;
  showEditColumn: boolean;
  permissionCatalogue: PermissionCatalogueEntry[] | null;
  roleOrderDirty: boolean;
  savingRoleOrder: boolean;
  draggedRoleId: string | null;
  dropTarget: { roleId: string; placement: DropPlacement } | null;
  onCreateRole: () => void;
  onEditRole: (role: Role) => void;
  onDeleteRole: (role: Role) => void;
  onSaveRoleOrder: () => void;
  onDiscardRoleOrder: () => void;
  onDragStart: (e: React.DragEvent, roleId: string) => void;
  onDragOver: (e: React.DragEvent, role: Role) => void;
  onDragLeave: (e: React.DragEvent, role: Role) => void;
  onDrop: (e: React.DragEvent, role: Role) => void;
  onMoveRole: (roleId: string, direction: -1 | 1) => void;
  onClearDragState: () => void;
}

export function RolesTable({
  roles,
  displayedRoles,
  canManageRoles,
  isRoleMovable,
  isRoleEditable,
  showActionsColumn,
  showReorderColumn,
  showEditColumn,
  permissionCatalogue,
  roleOrderDirty,
  savingRoleOrder,
  draggedRoleId,
  dropTarget,
  onCreateRole,
  onEditRole,
  onDeleteRole,
  onSaveRoleOrder,
  onDiscardRoleOrder,
  onDragStart,
  onDragOver,
  onDragLeave,
  onDrop,
  onMoveRole,
  onClearDragState,
}: RolesTableProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Roles</h2>
        <Button
          onClick={onCreateRole}
          disabled={!canManageRoles}
          title={
            canManageRoles
              ? undefined
              : "You need the org.roles.manage permission to create roles"
          }
        >
          <Plus className="size-4" />
          Create role
        </Button>
      </div>
      {roles.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <KeyRound className="size-6" />
            </EmptyMedia>
            <EmptyTitle>No roles yet</EmptyTitle>
            <EmptyDescription>Roles define what members can do in this organization.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <Card>
          <CardContent>
            <div className="max-h-[calc(100svh-14rem)] overflow-y-auto">
              <Table>
                <TableHeader className="[&_th]:sticky [&_th]:top-0 [&_th]:z-10 [&_th]:bg-card">
                  <TableRow>
                    <TableHead className="w-56">Name</TableHead>
                    <TableHead className="w-24" title="Debug: stored hierarchy position (lower = higher rank)">
                      Position
                    </TableHead>
                    <TableHead>Permissions</TableHead>
                    {showActionsColumn && (
                      <TableHead className="w-48 text-right">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedRoles.map((role, roleIndex) => (
                    <TableRow
                      key={role.role_id}
                      className={
                        "group" +
                        (draggedRoleId === role.role_id
                          ? " opacity-50"
                          : dropTarget?.roleId === role.role_id
                            ? dropTarget.placement === "before"
                              ? " shadow-[inset_0_2px_0_0_var(--primary)]"
                              : " shadow-[inset_0_-2px_0_0_var(--primary)]"
                            : "")
                      }
                      onDragOver={(e) => onDragOver(e, role)}
                      onDragLeave={(e) => onDragLeave(e, role)}
                      onDrop={(e) => onDrop(e, role)}
                    >
                      <TableCell className="py-3 whitespace-normal">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-medium">{role.name}</span>
                          {role.permissions.includes("*") && <Badge>Owner</Badge>}
                        </div>
                      </TableCell>
                      <TableCell className="py-3">
                        <span className="font-mono text-sm" title={`Row ${roleIndex + 1} in the displayed order`}>
                          {role.position}
                        </span>
                      </TableCell>
                      <TableCell className="py-3 whitespace-normal">
                        <RolePermissionsCell
                          roleName={role.name}
                          permissions={role.permissions}
                          catalogue={permissionCatalogue}
                        />
                      </TableCell>
                      {showActionsColumn && (
                        <TableCell className="py-3 text-right">
                          <div className="flex items-center justify-end gap-2 opacity-80 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                            {showReorderColumn && isRoleMovable(role) && (
                              <div className="inline-flex items-center gap-0.5 rounded-lg border border-border/60 bg-muted/40 p-0.5">
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  className="cursor-grab active:cursor-grabbing"
                                  draggable={!savingRoleOrder}
                                  disabled={savingRoleOrder}
                                  aria-label={`Drag to reorder ${role.name}`}
                                  title="Drag to reorder"
                                  onDragStart={(e) => onDragStart(e, role.role_id)}
                                  onDragEnd={onClearDragState}
                                >
                                  <GripVertical className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Move ${role.name} up`}
                                  title="Move up"
                                  disabled={
                                    savingRoleOrder ||
                                    !isRoleMovable(displayedRoles[roleIndex - 1] ?? role)
                                  }
                                  onClick={() => onMoveRole(role.role_id, -1)}
                                >
                                  <ChevronUp className="size-4" />
                                </Button>
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Move ${role.name} down`}
                                  title="Move down"
                                  disabled={
                                    savingRoleOrder ||
                                    !isRoleMovable(displayedRoles[roleIndex + 1] ?? role)
                                  }
                                  onClick={() => onMoveRole(role.role_id, 1)}
                                >
                                  <ChevronDown className="size-4" />
                                </Button>
                              </div>
                            )}
                            {showEditColumn && isRoleEditable(role) && (
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Edit ${role.name}`}
                                title="Edit role"
                                disabled={savingRoleOrder}
                                onClick={() => onEditRole(role)}
                              >
                                <Pencil className="size-4" />
                              </Button>
                            )}
                            {showEditColumn &&
                              isRoleEditable(role) &&
                              !role.permissions.includes("*") &&
                              !role.is_everyone && (
                              <Button
                                variant="destructive"
                                size="icon-sm"
                                aria-label={`Delete ${role.name}`}
                                title="Delete role"
                                disabled={savingRoleOrder}
                                onClick={() => onDeleteRole(role)}
                              >
                                <Trash2 className="size-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          </CardContent>
        </Card>
      )}
      {roleOrderDirty && (
        <div className="flex items-center justify-between p-2 bg-muted/50 rounded-lg border border-border/50">
          <div className="text-sm text-muted-foreground">
            Unsaved role order changes
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={onDiscardRoleOrder}>
              Discard
            </Button>
            <Button size="sm" disabled={savingRoleOrder} onClick={onSaveRoleOrder}>
              {savingRoleOrder ? "Saving…" : "Save order"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
