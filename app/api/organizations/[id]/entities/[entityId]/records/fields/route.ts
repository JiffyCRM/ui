import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { listMyOrganizations, MembershipError } from "@/lib/membership";
import { listFilterableFields, RecordError } from "@/lib/record";

/**
 * The record service's ListFilterableFields currently returns the system
 * columns twice — once from the filter builder (storage types like
 * "timestamptz") and once appended as UI-facing metadata ("datetime") —
 * which produces duplicate React keys in the filter UI. Keep one entry per
 * field name; the later, UI-facing metadata wins.
 */
function dedupeFilterableFields<T extends { name: string }>(fields: T[]): T[] {
  const byName = new Map<string, T>();
  for (const field of fields) {
    byName.set(field.name, field);
  }
  return [...byName.values()];
}

function errorStatus(error: MembershipError | RecordError): number {
  switch (error.grpcCode) {
    case grpc.status.UNAUTHENTICATED:
      return 401;
    case grpc.status.PERMISSION_DENIED:
      return 403;
    case grpc.status.INVALID_ARGUMENT:
      return 400;
    case grpc.status.NOT_FOUND:
      return 404;
    default:
      return 500;
  }
}

/** Filterable field metadata for an entity, provided by the record service. */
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
    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const fields = await listFilterableFields(user.id, id, entityId);
    return NextResponse.json({ fields: dedupeFilterableFields(fields) });
  } catch (error) {
    if (error instanceof RecordError) {
      const status = errorStatus(error);
      return NextResponse.json(
        {
          error: "Failed to fetch filterable fields",
          details:
            status === 403
              ? "You don't have permission to view records in this organization."
              : error.detail || "Failed to fetch filterable fields",
        },
        { status },
      );
    }
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to fetch filterable fields", details: error.message },
        { status: errorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
