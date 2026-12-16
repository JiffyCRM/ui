"use client";

import Link from "next/link";

import { Plus, ChevronLeft, Database, MoreVertical, Pencil, Trash2 } from "lucide-react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Empty, EmptyHeader, EmptyMedia, EmptyTitle, EmptyDescription } from "@/components/ui/empty";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

interface EntityField {
  id: string;
  name: string;
  display_name: string;
  description: string;
  field_type: string;
  is_required: boolean;
  is_unique: boolean;
  is_sensitive: boolean;
  is_default: boolean;
  enum_options: string[];
  reference_entity_id: string;
  sort_order: number;
}

interface EntityWithFields {
  id: string;
  name: string;
  display_name: string;
  description: string;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  fields: EntityField[];
}

interface EntitiesViewProps {
  entities: EntityWithFields[];
  selectedEntity: EntityWithFields | null;
  organizationId: string;
  onCreateEntity: () => void;
  canDeleteEntities: boolean;
  onDeleteEntity: (entity: EntityWithFields) => void;
  canUpdateEntities: boolean;
  onEditEntity: (entity: EntityWithFields) => void;
}

export function EntitiesView({
  entities,
  selectedEntity,
  organizationId,
  onCreateEntity,
  canDeleteEntities,
  onDeleteEntity,
  canUpdateEntities,
  onEditEntity,
}: EntitiesViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Entities</h2>
        <Button onClick={onCreateEntity}>
          <Plus className="size-4" />
          Create entity
        </Button>
      </div>
      {selectedEntity ? (
        <div className="space-y-4">
          <Link
            href={`/organizations/${organizationId}?section=entities`}
            className="inline-flex items-center gap-2"
          >
            <ChevronLeft className="size-4" />
            All entities
          </Link>
          <Card>
            <CardHeader>
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <CardTitle className="text-lg">{selectedEntity.display_name}</CardTitle>
                    {selectedEntity.is_default && <Badge variant="secondary">Default</Badge>}
                    <Badge variant="outline">{selectedEntity.name}</Badge>
                  </div>
                  <CardDescription>
                    {selectedEntity.description || "No description"}
                  </CardDescription>
                </div>
                {canUpdateEntities && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => onEditEntity(selectedEntity)}
                  >
                    <Pencil className="size-4" />
                    Edit entity
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <h3 className="font-medium">Fields</h3>
              {selectedEntity.fields.length === 0 ? (
                <p className="text-sm text-muted-foreground">No fields defined yet.</p>
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Field</TableHead>
                      <TableHead>Type</TableHead>
                      <TableHead>Flags</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {selectedEntity.fields.map((field) => (
                      <TableRow key={field.id}>
                        <TableCell>
                          <p className="font-medium">{field.display_name}</p>
                          <p className="text-xs text-muted-foreground">{field.name}</p>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{field.field_type}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            {field.is_required && <Badge>Required</Badge>}
                            {field.is_unique && <Badge variant="outline">Unique</Badge>}
                            {field.is_sensitive && <Badge variant="outline">Sensitive</Badge>}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </CardContent>
          </Card>
        </div>
      ) : entities.length === 0 ? (
        <Empty>
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Database />
            </EmptyMedia>
            <EmptyTitle>No entities yet</EmptyTitle>
            <EmptyDescription>
              Create your first entity to start structuring this organization&apos;s data.
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {entities.map((entity) => (
            <Card key={entity.id}>
              <CardHeader>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-lg">{entity.display_name}</CardTitle>
                  {entity.is_default && <Badge variant="secondary">Default</Badge>}
                </div>
                <CardDescription>{entity.description || "No description"}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {entity.fields.length} field{entity.fields.length === 1 ? "" : "s"}
                </p>
              </CardContent>
              <CardFooter className="justify-between">
                <Button
                  variant="ghost"
                  size="sm"
                  nativeButton={false}
                  render={
                    <Link
                      href={`/organizations/${organizationId}?section=entities&entity=${entity.name}`}
                    />
                  }
                >
                  Open
                </Button>
                {(canDeleteEntities || canUpdateEntities) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={`Actions for ${entity.display_name}`}
                      className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                    >
                      <MoreVertical className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canDeleteEntities && (
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => onDeleteEntity(entity)}
                        >
                          <Trash2 className="size-4" />
                          Delete entity
                        </DropdownMenuItem>
                      )}
                      {canDeleteEntities && canUpdateEntities && <DropdownMenuSeparator />}
                      {canUpdateEntities && (
                        <DropdownMenuItem onClick={() => onEditEntity(entity)}>
                          <Pencil className="size-4" />
                          Edit entity
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </CardFooter>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
