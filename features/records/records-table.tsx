"use client";

import { MoreVertical, Pencil, Trash2 } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { CrmRecord, EntityField } from "./records-types";
import {
  fieldLabel,
  formatDateTime,
  formatValue,
  recordLabel,
} from "./records-utils";

interface RecordsTableProps {
  records: CrmRecord[];
  /** Entity fields in sort order; one column each. */
  fields: EntityField[];
  canUpdate: boolean;
  canDelete: boolean;
  onEdit: (record: CrmRecord) => void;
  onDelete: (record: CrmRecord) => void;
}

/** Records table with per-row edit/delete actions. */
export function RecordsTable({
  records,
  fields,
  canUpdate,
  canDelete,
  onEdit,
  onDelete,
}: RecordsTableProps) {
  return (
    <div className="overflow-x-auto rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {fields.map((field) => (
              <TableHead key={field.id}>{fieldLabel(field)}</TableHead>
            ))}
            <TableHead>Created</TableHead>
            <TableHead className="text-right">
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map((record) => (
            <TableRow key={record.id}>
              {fields.map((field) => (
                <TableCell key={field.id} className="whitespace-nowrap">
                  {formatValue(record.data?.[field.name], field.field_type)}
                </TableCell>
              ))}
              <TableCell className="whitespace-nowrap text-muted-foreground">
                {formatDateTime(record.created_at)}
              </TableCell>
              <TableCell className="text-right">
                {(canUpdate || canDelete) && (
                  <DropdownMenu>
                    <DropdownMenuTrigger
                      aria-label={`Actions for record ${recordLabel(record, fields)}`}
                      className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
                    >
                      <MoreVertical className="size-4" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      {canUpdate && (
                        <DropdownMenuItem onClick={() => onEdit(record)}>
                          <Pencil className="size-4" />
                          Edit
                        </DropdownMenuItem>
                      )}
                      {canUpdate && canDelete && <DropdownMenuSeparator />}
                      {canDelete && (
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => onDelete(record)}
                        >
                          <Trash2 className="size-4" />
                          Delete
                        </DropdownMenuItem>
                      )}
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}