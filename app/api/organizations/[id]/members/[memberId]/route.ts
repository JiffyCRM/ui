import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  listMyOrganizations,
  assignRoles,
  removeRoles,
  removeMember,
  MembershipError,
} from "@/lib/membership";

function mapMembershipError(error: unknown, fallback: string) {
  if (error instanceof MembershipError) {
    const status =
      error.grpcCode === grpc.status.UNAUTHENTICATED
        ? 401
        : error.grpcCode === grpc.status.PERMISSION_DENIED
          ? 403
          : error.grpcCode === grpc.status.NOT_FOUND
            ? 404
            : error.grpcCode === grpc.status.INVALID_ARGUMENT
              ? 400
              : error.grpcCode === grpc.status.ALREADY_EXISTS
                ? 409
                : 500;
    return NextResponse.json({ error: fallback, details: error.message }, { status });
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

async function requireOrganization(userId: string, organizationId: string) {
  const response = await listMyOrganizations(userId);
  return response.organizations.find((org) => org.organization_id === organizationId);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

/** Kick a member from the organization. */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, memberId } = await params;
    if (memberId === user.id) {
      return NextResponse.json({ error: "You cannot kick yourself" }, { status: 400 });
    }

    const organization = await requireOrganization(user.id, id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    await removeMember(user.id, id, memberId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return mapMembershipError(error, "Failed to remove member");
  }
}

/**
 * Set a member's roles by diff: assigns add_role_ids and removes
 * remove_role_ids (either may be empty; the membership service enforces
 * org.roles.assign and role hierarchy).
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; memberId: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id, memberId } = await params;
    const body = await request.json().catch(() => null);
    const addRoleIds = body?.add_role_ids ?? [];
    const removeRoleIds = body?.remove_role_ids ?? [];
    if (!isStringArray(addRoleIds) || !isStringArray(removeRoleIds)) {
      return NextResponse.json(
        { error: "add_role_ids and remove_role_ids must be string arrays" },
        { status: 400 },
      );
    }

    const organization = await requireOrganization(user.id, id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    if (addRoleIds.length > 0) {
      await assignRoles(user.id, id, memberId, addRoleIds);
    }
    if (removeRoleIds.length > 0) {
      await removeRoles(user.id, id, memberId, removeRoleIds);
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return mapMembershipError(error, "Failed to update member roles");
  }
}
