import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  listMyOrganizations,
  updateRole,
  deleteRole,
  MembershipError,
} from "@/lib/membership";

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
 * Update a role. Body: `{ name?, permissions? }` — a present `permissions`
 * list replaces the role's set wholesale; omit `name` to keep it (required
 * for @everyone, whose name the service refuses to change).
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; roleId: string }> }
) {
  let submittedName = "";
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, roleId } = await params;
    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : undefined;
    submittedName = name ?? "";
    const permissions = Array.isArray(body?.permissions)
      ? body.permissions.filter(
          (code: unknown): code is string => typeof code === "string" && code.trim().length > 0,
        )
      : undefined;

    if (name === undefined && permissions === undefined) {
      return NextResponse.json(
        { error: "Nothing to update: provide a name and/or permissions" },
        { status: 400 },
      );
    }
    if (name !== undefined && !name) {
      return NextResponse.json({ error: "Role name cannot be empty" }, { status: 400 });
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const role = await updateRole(user.id, id, roleId, { name, permissions });
    return NextResponse.json({ role });
  } catch (error) {
    if (error instanceof MembershipError) {
      if (error.grpcCode === grpc.status.ALREADY_EXISTS) {
        return NextResponse.json(
          {
            error: submittedName
              ? `A role named "${submittedName}" already exists`
              : "A role with this name already exists",
            code: "ROLE_NAME_EXISTS",
          },
          { status: 409 },
        );
      }
      return NextResponse.json(
        { error: "Failed to update role", details: error.message },
        { status: membershipErrorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/**
 * Delete a role. The membership service enforces org.roles.manage and
 * that the role sits below the caller's highest role; @everyone and
 * Owner cannot be deleted.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; roleId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, roleId } = await params;
    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    await deleteRole(user.id, id, roleId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to delete role", details: error.message },
        { status: membershipErrorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
