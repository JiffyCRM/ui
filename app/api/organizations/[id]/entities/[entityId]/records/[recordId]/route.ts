import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  deleteRecord,
  getRecord,
  RecordError,
  updateRecord,
} from "@/lib/record";
import { listMyOrganizations, MembershipError } from "@/lib/membership";

function errorStatus(error: MembershipError | RecordError): number {
  switch (error.grpcCode) {
    case grpc.status.UNAUTHENTICATED:
      return 401;
    case grpc.status.PERMISSION_DENIED:
      return 403;
    case grpc.status.NOT_FOUND:
      return 404;
    case grpc.status.INVALID_ARGUMENT:
      return 400;
    case grpc.status.ALREADY_EXISTS:
      return 409;
    default:
      return 500;
  }
}

type RecordAction = "fetch" | "update" | "delete";

function recordErrorResponse(
  error: unknown,
  action: RecordAction,
): NextResponse {
  if (error instanceof RecordError) {
    const status = errorStatus(error);
    const verb =
      action === "fetch" ? "fetch" : action === "update" ? "update" : "delete";
    const message =
      status === 403
        ? `You don't have permission to ${verb} records in this organization.`
        : status === 409
          ? "A record with these unique field values already exists."
          : status === 404
            ? "Record not found."
            : error.detail || `Failed to ${verb} record`;
    return NextResponse.json(
      { error: `Failed to ${verb} record`, details: message },
      { status },
    );
  }
  if (error instanceof MembershipError) {
    return NextResponse.json(
      { error: "Internal server error", details: error.message },
      { status: errorStatus(error) },
    );
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

async function requireOrganization(userId: string, organizationId: string) {
  const response = await listMyOrganizations(userId);
  return response.organizations.find((org) => org.organization_id === organizationId);
}

/** Fetch a single record, including sensitive values, for the edit form. */
export async function GET(
  request: NextRequest,
  {
    params,
  }: { params: Promise<{ id: string; entityId: string; recordId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entityId, recordId } = await params;
    const organization = await requireOrganization(user.id, id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const record = await getRecord(user.id, id, recordId);
    if (record.entity_definition_id !== entityId) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    return NextResponse.json({ record });
  } catch (error) {
    return recordErrorResponse(error, "fetch");
  }
}

/**
 * Replace a record's field values. `data` is the complete desired state; the
 * record service enforces record.update and validates values against the
 * entity's current field definitions.
 */
export async function PUT(
  request: NextRequest,
  {
    params,
  }: { params: Promise<{ id: string; entityId: string; recordId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entityId, recordId } = await params;
    const organization = await requireOrganization(user.id, id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || typeof body.data !== "object" || body.data === null || Array.isArray(body.data)) {
      return NextResponse.json(
        { error: "A data object is required" },
        { status: 400 },
      );
    }

    const record = await updateRecord(
      user.id,
      id,
      recordId,
      body.data as Record<string, unknown>,
    );
    if (record.entity_definition_id !== entityId) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }
    return NextResponse.json({ record });
  } catch (error) {
    return recordErrorResponse(error, "update");
  }
}

/** Delete a record. The record service enforces record.delete. */
export async function DELETE(
  request: NextRequest,
  {
    params,
  }: { params: Promise<{ id: string; entityId: string; recordId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entityId, recordId } = await params;
    const organization = await requireOrganization(user.id, id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    // Fetch first so a record from another entity in the same org 404s
    // instead of being deleted through this route's scope.
    const existing = await getRecord(user.id, id, recordId);
    if (existing.entity_definition_id !== entityId) {
      return NextResponse.json({ error: "Record not found" }, { status: 404 });
    }

    await deleteRecord(user.id, id, recordId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return recordErrorResponse(error, "delete");
  }
}