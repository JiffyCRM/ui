"use client";

import Link from "next/link";

import {
  Plus,
  ChevronLeft,
  ChevronRight,
  Database,
  MoreVertical,
  Pencil,
  Trash2,
} from "lucide-react";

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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EntityRecordsView } from "@/features/records/entity-records-view";

export interface EntityField {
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

export interface EntityWithFields {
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
  entityView: "fields" | "records";
  organizationId: string;
  onCreateEntity: () => void;
  canDeleteEntities: boolean;
  onDeleteEntity: (entity: EntityWithFields) => void;
  canUpdateEntities: boolean;
  onEditEntity: (entity: EntityWithFields) => void;
  canCreateRecords: boolean;
}

export function EntitiesView({
  entities,
  selectedEntity,
  entityView,
  organizationId,
  onCreateEntity,
  canDeleteEntities,
  onDeleteEntity,
  canUpdateEntities,
  onEditEntity,
  canCreateRecords,
}: EntitiesViewProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Entities</h2>
        {!selectedEntity && (
          <Button onClick={onCreateEntity}>
            <Plus className="size-4" />
            Create entity
          </Button>
        )}
      </div>
      {selectedEntity ? (
        <div className="space-y-4">
          <Link
            href={`/organizations/${organizationId}/entities`}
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
                  <Collapsible className="group/description">
                    <CollapsibleTrigger className="group/description-trigger inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
                      <ChevronRight className="size-4 transition-transform group-aria-expanded/description-trigger:rotate-90" />
                      Description
                    </CollapsibleTrigger>
                    <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-200 data-ending-style:h-0 data-starting-style:h-0">
                      <CardDescription className="pt-1.5">
                        {selectedEntity.description || "No description"}
                      </CardDescription>
                    </CollapsibleContent>
                  </Collapsible>
                </div>
                {/* Editing the definition belongs on the fields page; the
                    records page is for browsing data. */}
                {canUpdateEntities && entityView === "fields" && (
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
              {entityView === "fields" ? (
                <>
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
                          <TableHead>Description</TableHead>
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
                                {field.is_required && (
                                  <Badge
                                    variant="outline"
                                    className="border-primary/40 bg-primary/10 text-primary"
                                  >
                                    Required
                                  </Badge>
                                )}
                                {field.is_unique && <Badge variant="outline">Unique</Badge>}
                                {field.is_sensitive && (
                                  <Badge
                                    variant="outline"
                                    className="border-primary/40 bg-primary/10 text-primary"
                                  >
                                    Sensitive
                                  </Badge>
                                )}
                                {field.enum_options.map((option) => (
                                  <Badge key={option} variant="outline">
                                    {option}
                                  </Badge>
                                ))}
                              </div>
                            </TableCell>
                            <TableCell className="max-w-md text-sm whitespace-pre-wrap text-muted-foreground">
                              {field.description || "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="font-medium">Records</h3>
                      <p className="text-sm text-muted-foreground">
                        All {selectedEntity.display_name} records.
                      </p>
                    </div>
                    {canCreateRecords && (
                      <Button
                        nativeButton={false}
                        render={
                          <Link
                            href={`/organizations/${organizationId}/entities/${selectedEntity.name}/records/new`}
                          />
                        }
                      >
                        <Plus className="size-4" />
                        New record
                      </Button>
                    )}
                  </div>
                  <EntityRecordsView
                    key={selectedEntity.id}
                    organizationId={organizationId}
                    entity={selectedEntity}
                  />
                </>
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
              <CardFooter className="justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    nativeButton={false}
                    render={
                      <Link
                        href={`/organizations/${organizationId}/entities?entity=${entity.name}&view=fields`}
                      />
                    }
                  >
                    Fields
                  </Button>
                  <Button
                    variant="default"
                    size="sm"
                    nativeButton={false}
                    render={
                      <Link
                        href={`/organizations/${organizationId}/entities?entity=${entity.name}`}
                      />
                    }
                  >
                    Open
                  </Button>
                </div>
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
