import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { listMyOrganizations, reorderRoles, MembershipError } from "@/lib/membership";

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

/**
 * Persist a new role hierarchy order. Body: `{ role_ids }` containing every
 * role below the caller's highest role (excluding @everyone), lowest first.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const body = await request.json().catch(() => null);
    const roleIds = Array.isArray(body?.role_ids)
      ? body.role_ids.filter(
          (roleId: unknown): roleId is string =>
            typeof roleId === "string" && roleId.trim().length > 0,
        )
      : null;

    if (roleIds === null) {
      return NextResponse.json(
        { error: "A list of role_ids is required" },
        { status: 400 },
      );
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const roles = await reorderRoles(user.id, id, roleIds);
    return NextResponse.json({ roles });
  } catch (error) {
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to reorder roles", details: error.message },
        { status: membershipErrorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
