import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  createEntity,
  createField,
  EntityError,
  FIELD_TYPE_NAMES,
  getOrganizationEntitiesJson,
} from "@/lib/entity";
import { listMyOrganizations, checkPermission, MembershipError } from "@/lib/membership";
import { resolveOrchestraAddr } from "@/lib/orchestra-addr";
import { getOrganizationEntitiesViaOrchestra, OrchestraError } from "@/lib/orchestra";

function membershipErrorStatus(error: MembershipError): number {
  switch (error.grpcCode) {
    case grpc.status.UNAUTHENTICATED:
      return 401;
    case grpc.status.PERMISSION_DENIED:
      return 403;
    case grpc.status.INVALID_ARGUMENT:
      return 400;
    case grpc.status.ALREADY_EXISTS:
      return 409;
    case grpc.status.NOT_FOUND:
      return 404;
    default:
      return 500;
  }
}

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;

    // Screen data comes from Orchestra when ORCHESTRA_ADDR is set
    // (gate + schema + one batched capability check inside Orchestra),
    // otherwise from the direct fan-out below. The createdBy
    // sanitization after this block applies to both paths.
    let entitiesWithFields: Awaited<ReturnType<typeof getOrganizationEntitiesJson>>["entities"];
    let json: string;
    let canDeleteEntities: boolean;
    let canUpdateEntities: boolean;
    let canCreateRecords: boolean;

    const orchestraAddr = resolveOrchestraAddr();
    if (orchestraAddr) {
      try {
        const data = await getOrganizationEntitiesViaOrchestra(orchestraAddr, user.id, id);
        entitiesWithFields = data.entities;
        json = data.json;
        canDeleteEntities = data.canDeleteEntities;
        canUpdateEntities = data.canUpdateEntities;
        canCreateRecords = data.canCreateRecords;
      } catch (error) {
        if (error instanceof OrchestraError) {
          throw new MembershipError(error.grpcCode);
        }
        throw error;
      }
    } else {
      const response = await listMyOrganizations(user.id);
      const organization = response.organizations.find((org) => org.organization_id === id);

      if (!organization) {
        return NextResponse.json({ error: "Organization not found" }, { status: 404 });
      }

      const [
        fetched,
        fetchedCanDeleteEntities,
        fetchedCanUpdateEntities,
        fetchedCanCreateRecords,
      ] = await Promise.all([
        getOrganizationEntitiesJson(user.id, id),
        // Best-effort: hide the delete/edit actions when the checks fail; the
        // entity service still enforces its permissions per operation.
        checkPermission(user.id, id, "entity.definition.delete").catch(() => false),
        checkPermission(user.id, id, "entity.definition.update").catch(() => false),
        checkPermission(user.id, id, "record.create").catch(() => false),
      ]);
      entitiesWithFields = fetched.entities;
      json = fetched.json;
      canDeleteEntities = fetchedCanDeleteEntities;
      canUpdateEntities = fetchedCanUpdateEntities;
      canCreateRecords = fetchedCanCreateRecords;
    }

    // The backend JSON is the full protojson payload (including created_by
    // internal IDs); strip those before exposing it to the browser.
    let sanitizedJson = "";
    if (json) {
      try {
        const parsed = JSON.parse(json) as {
          entities?: { entity?: Record<string, unknown>; fields?: Record<string, unknown>[] }[];
        };
        for (const item of parsed.entities ?? []) {
          delete item.entity?.createdBy;
          for (const field of item.fields ?? []) {
            delete field.createdBy;
          }
        }
        sanitizedJson = JSON.stringify(parsed);
      } catch {
        sanitizedJson = "";
      }
    }

    return NextResponse.json({
      entities: entitiesWithFields,
      json: sanitizedJson,
      canDeleteEntities,
      canUpdateEntities,
      canCreateRecords,
    });
  } catch (error) {
    if (error instanceof EntityError || error instanceof MembershipError) {
      const status =
        error.grpcCode === grpc.status.UNAUTHENTICATED
          ? 401
          : error.grpcCode === grpc.status.PERMISSION_DENIED
            ? 403
            : error.grpcCode === grpc.status.NOT_FOUND
              ? 404
              : 500;
      return NextResponse.json(
        { error: "Failed to fetch entities", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  let submittedName = "";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    submittedName = name;
    const displayName = typeof body?.displayName === "string" ? body.displayName.trim() : "";
    const description = typeof body?.description === "string" ? body.description.trim() : "";
    const fields = Array.isArray(body?.fields) ? body.fields : [];

    if (!name) {
      return NextResponse.json(
        { error: "Entity name is required" },
        { status: 400 },
      );
    }

    // Entity name must not collide with field type names.
    if (FIELD_TYPE_NAMES.has(name.toLowerCase())) {
      return NextResponse.json(
        { error: `Entity name "${name}" conflicts with a reserved field type` },
        { status: 409 },
      );
    }

    // Validate each field has a name and type.
    for (const field of fields) {
      if (!field.name || typeof field.name !== "string") {
        return NextResponse.json(
          { error: "Every field must have a name" },
          { status: 400 },
        );
      }
      if (!field.fieldType || typeof field.fieldType !== "string") {
        return NextResponse.json(
          { error: `Field "${field.name}" must have a type` },
          { status: 400 },
        );
      }
      if (FIELD_TYPE_NAMES.has(field.name.toLowerCase())) {
        return NextResponse.json(
          { error: `Field name "${field.name}" conflicts with a reserved field type` },
          { status: 409 },
        );
      }
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const entity = await createEntity(user.id, id, {
      name,
      displayName: displayName || name,
      description,
    });

    // Create each field in order. Field failures are non-fatal — the entity
    // is already created, so we collect errors but don't fail the request.
    const fieldErrors: string[] = [];
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      try {
        await createField(user.id, id, {
          entityId: entity.id,
          name: field.name,
          displayName: field.displayName || field.name,
          description: field.description || "",
          fieldType: field.fieldType,
          isRequired: Boolean(field.isRequired),
          isUnique: Boolean(field.isUnique),
          isSensitive: Boolean(field.isSensitive),
          enumOptions:
            field.fieldType === "enum" ? field.enumOptions : [],
          referenceEntityId: field.referenceEntityId || undefined,
          sortOrder: i * 10,
        });
      } catch (err) {
        fieldErrors.push(
          `Field "${field.name}": ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    return NextResponse.json(
      { entity, fieldErrors },
      { status: fieldErrors.length > 0 ? 207 : 201 },
    );
  } catch (error) {
    if (error instanceof EntityError) {
      const status =
        error.grpcCode === grpc.status.ALREADY_EXISTS
          ? 409
          : membershipErrorStatus(error);
      return NextResponse.json(
        {
          error: submittedName
            ? `An entity named "${submittedName}" already exists`
            : "Failed to create entity",
          details: error.message,
          code: "ENTITY_NAME_EXISTS",
        },
        { status },
      );
    }
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to create entity", details: error.message },
        { status: membershipErrorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
