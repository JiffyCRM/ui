import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  createField,
  deleteEntity,
  deleteField,
  EntityError,
  type EntityDefinition,
  FIELD_TYPE_NAMES,
  listFields,
  updateEntity,
  updateField,
} from "@/lib/entity";
import { listMyOrganizations, MembershipError } from "@/lib/membership";

function errorStatus(error: MembershipError | EntityError): number {
  switch (error.grpcCode) {
    case grpc.status.UNAUTHENTICATED:
      return 401;
    case grpc.status.PERMISSION_DENIED:
      return 403;
    case grpc.status.NOT_FOUND:
      return 404;
    case grpc.status.INVALID_ARGUMENT:
      return 400;
    default:
      return 500;
  }
}

/**
 * Delete an entity definition from the organization. The entity service
 * enforces entity.definition.delete and cascades the entity's fields.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; entityId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entityId } = await params;
    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    await deleteEntity(user.id, id, entityId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof EntityError || error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to delete entity", details: error.message },
        { status: errorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

interface SubmittedField {
  id?: string;
  name: string;
  displayName: string;
  /** Omitted (undefined) by the client for locked default fields, so the
   *  service leaves their MCP description untouched. */
  description?: string;
  fieldType: string;
  enumOptions: string[];
  isRequired: boolean;
  isUnique: boolean;
  isSensitive: boolean;
}

/**
 * Validate the fields that would be created. Runs before any service call
 * so invalid input never leaves a partially synced entity.
 */
function validateNewFields(fields: unknown[]): string | null {
  const seen = new Set<string>();
  for (const field of fields) {
    if (!field || typeof field !== "object") {
      return "Every field must be an object";
    }
    const { name, fieldType } = field as Record<string, unknown>;
    if (!name || typeof name !== "string" || !name.trim()) {
      return "Every field must have a name";
    }
    if (!fieldType || typeof fieldType !== "string") {
      return `Field "${name}" must have a type`;
    }
    if (!FIELD_TYPE_NAMES.has(fieldType)) {
      return `Field "${name}" has an unknown type "${fieldType}"`;
    }
    if (FIELD_TYPE_NAMES.has(name.toLowerCase())) {
      return `Field name "${name}" conflicts with a reserved field type`;
    }
    if (seen.has(name.toLowerCase())) {
      return `Duplicate field name "${name}"`;
    }
    seen.add(name.toLowerCase());
  }
  return null;
}

function toSubmittedFields(value: unknown): SubmittedField[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value.map((field) => {
    const raw = (field ?? {}) as Record<string, unknown>;
    const enumOptions = Array.isArray(raw.enumOptions)
      ? raw.enumOptions.filter((option): option is string => typeof option === "string")
      : [];
    return {
      id: typeof raw.id === "string" && raw.id ? raw.id : undefined,
      name: typeof raw.name === "string" ? raw.name.trim() : "",
      displayName: typeof raw.displayName === "string" ? raw.displayName.trim() : "",
      description: typeof raw.description === "string" ? raw.description : undefined,
      fieldType: typeof raw.fieldType === "string" ? raw.fieldType : "",
      enumOptions,
      isRequired: Boolean(raw.isRequired),
      isUnique: Boolean(raw.isUnique),
      isSensitive: Boolean(raw.isSensitive),
    };
  });
}

/**
 * Update an entity definition and sync its fields to the submitted list.
 * Fields with an id are updated, fields without one are created, and fields
 * of the entity missing from the list are deleted. The entity service
 * enforces entity.definition.update / entity.field.* per operation; the
 * entity name (slug), field names, and field types are immutable, so those
 * inputs are ignored for existing entries. Field-level failures are
 * collected and reported with a 207, matching the create flow.
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; entityId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entityId } = await params;
    const body = await request.json().catch(() => null);
    const displayName =
      typeof body?.displayName === "string" ? body.displayName.trim() : "";
    const description = typeof body?.description === "string" ? body.description : undefined;
    const submittedFields = toSubmittedFields(body?.fields);

    if (!displayName && description === undefined && submittedFields === null) {
      return NextResponse.json(
        { error: "Nothing to update: provide displayName, description, or fields" },
        { status: 400 },
      );
    }

    const newFields = (submittedFields ?? []).filter((field) => !field.id);
    if (newFields.length > 0) {
      const validationError = validateNewFields(newFields);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    // Update the entity itself first: a failure here (e.g. permission
    // denied, or the MCP description lock on default entities) aborts
    // before any field is touched.
    let entity: EntityDefinition | undefined;
    if (displayName || description !== undefined) {
      entity = await updateEntity(user.id, id, entityId, {
        ...(displayName ? { displayName } : {}),
        ...(description !== undefined ? { description } : {}),
      });
    }

    if (submittedFields === null) {
      return NextResponse.json({ entity, fieldErrors: [] });
    }

    const currentFields = await listFields(user.id, id, entityId);
    const currentIds = new Set(currentFields.map((field) => field.id));

    // New fields are appended below the current maximum sort order.
    let nextSortOrder = currentFields.reduce(
      (max, field) => Math.max(max, field.sort_order),
      0,
    );

    const fieldErrors: string[] = [];
    const syncedIds = new Set<string>();
    for (const field of submittedFields) {
      try {
        if (field.id) {
          if (!currentIds.has(field.id)) {
            throw new Error(`Field "${field.name || field.id}" does not belong to this entity`);
          }
          syncedIds.add(field.id);
          await updateField(user.id, id, field.id, {
            displayName: field.displayName || field.name,
            description: field.description,
            isRequired: field.isRequired,
            isUnique: field.isUnique,
            isSensitive: field.isSensitive,
            enumOptions: field.enumOptions,
          });
        } else {
          nextSortOrder += 10;
          await createField(user.id, id, {
            entityId,
            name: field.name,
            displayName: field.displayName || field.name,
            description: field.description ?? "",
            fieldType: field.fieldType,
            isRequired: field.isRequired,
            isUnique: field.isUnique,
            isSensitive: field.isSensitive,
            enumOptions: field.enumOptions,
            referenceEntityId: "",
            sortOrder: nextSortOrder,
          });
        }
      } catch (err) {
        fieldErrors.push(
          `Field "${field.name || field.id}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    // Fields of the entity that are missing from the submission are deleted.
    for (const current of currentFields) {
      if (syncedIds.has(current.id)) {
        continue;
      }
      try {
        await deleteField(user.id, id, current.id);
      } catch (err) {
        fieldErrors.push(
          `Field "${current.display_name || current.name}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return NextResponse.json(
      { entity, fieldErrors },
      { status: fieldErrors.length > 0 ? 207 : 200 },
    );
  } catch (error) {
    if (error instanceof EntityError || error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to update entity", details: error.message },
        { status: errorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}