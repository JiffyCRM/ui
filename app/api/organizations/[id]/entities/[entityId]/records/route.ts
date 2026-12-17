import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { listMyOrganizations, checkPermission, MembershipError } from "@/lib/membership";
import {
  createRecord,
  listRecords,
  RecordError,
  type RecordFilter,
  type RecordSort,
} from "@/lib/record";

function errorStatus(error: MembershipError | RecordError): number {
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

function recordErrorResponse(
  error: unknown,
  action: "create" | "fetch",
): NextResponse {
  if (error instanceof RecordError) {
    const status = errorStatus(error);
    const message =
      status === 403
        ? action === "create"
          ? "You don't have permission to create records in this organization."
          : "You don't have permission to view records in this organization."
        : status === 409
          ? "A record with these unique field values already exists."
          : error.detail || (action === "create" ? "Failed to create record" : "Failed to fetch records");
    return NextResponse.json(
      {
        error: action === "create" ? "Failed to create record" : "Failed to fetch records",
        details: message,
      },
      { status },
    );
  }
  if (error instanceof MembershipError) {
    return NextResponse.json(
      {
        error: action === "create" ? "Failed to create record" : "Failed to fetch records",
        details: error.message,
      },
      { status: errorStatus(error) },
    );
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

function parseFilters(raw: string | null): RecordFilter[] | null {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    const filters: RecordFilter[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") {
        return null;
      }
      const { field, op, value } = entry as Record<string, unknown>;
      if (typeof field !== "string" || !field || typeof op !== "string" || !op) {
        return null;
      }
      filters.push({ field, op, ...(value !== undefined ? { value } : {}) });
    }
    return filters;
  } catch {
    return null;
  }
}

function parseSort(raw: string | null): RecordSort[] | null {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    const sort: RecordSort[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") {
        return null;
      }
      const { field, direction } = entry as Record<string, unknown>;
      if (
        typeof field !== "string" ||
        !field ||
        (direction !== "asc" && direction !== "desc")
      ) {
        return null;
      }
      sort.push({ field, direction });
    }
    return sort;
  } catch {
    return null;
  }
}

/**
 * List records for an entity, optionally filtered/sorted/paginated. Filters
 * and sort are JSON-encoded query parameters; the record service validates
 * allowed operators and field names against the entity definition.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; entityId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, entityId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const filters = parseFilters(searchParams.get("filters"));
    if (filters === null) {
      return NextResponse.json(
        { error: "Invalid filters parameter" },
        { status: 400 },
      );
    }
    const sort = parseSort(searchParams.get("sort"));
    if (sort === null) {
      return NextResponse.json(
        { error: "Invalid sort parameter" },
        { status: 400 },
      );
    }

    const parsedLimit = Number(searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(200, Math.max(1, Math.trunc(parsedLimit)))
      : 50;
    const parsedOffset = Number(searchParams.get("offset") ?? "0");
    const offset = Number.isFinite(parsedOffset)
      ? Math.max(0, Math.trunc(parsedOffset))
      : 0;

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const [result, canUpdateRecords, canDeleteRecords] = await Promise.all([
      listRecords(user.id, id, {
        entityDefinitionId: entityId,
        filters,
        sort,
        limit,
        offset,
      }),
      // Best-effort: hide the edit/delete actions when the checks fail; the
      // record service still enforces its permissions per operation.
      checkPermission(user.id, id, "record.update").catch(() => false),
      checkPermission(user.id, id, "record.delete").catch(() => false),
    ]);

    return NextResponse.json({
      records: result.records,
      totalCount: result.total_count,
      canUpdateRecords,
      canDeleteRecords,
    });
  } catch (error) {
    return recordErrorResponse(error, "fetch");
  }
}

/**
 * Create a record for an entity. The record service enforces record.create,
 * validates the submitted field values against the entity definition, and
 * owns the actual record data.
 */
export async function POST(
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
    const data = body?.data;
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return NextResponse.json(
        { error: "Record data must be an object" },
        { status: 400 },
      );
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const record = await createRecord(user.id, id, {
      entityDefinitionId: entityId,
      data: data as Record<string, unknown>,
    });

    return NextResponse.json({ record }, { status: 201 });
  } catch (error) {
    return recordErrorResponse(error, "create");
  }
}
