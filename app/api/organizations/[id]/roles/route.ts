import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  listMyOrganizations,
  listRoles,
  createRole,
  checkPermission,
  MembershipError,
} from "@/lib/membership";
import { resolveOrchestraAddr } from "@/lib/orchestra-addr";
import { getOrganizationRolesViaOrchestra, OrchestraError } from "@/lib/orchestra";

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

    // Strangler branch: screen-level Orchestra RPC when ORCHESTRA_ADDR
    // is set; direct path below remains the default.
    const orchestraAddr = resolveOrchestraAddr();
    if (orchestraAddr) {
      try {
        const data = await getOrganizationRolesViaOrchestra(orchestraAddr, user.id, id);
        return NextResponse.json(data);
      } catch (error) {
        if (error instanceof OrchestraError) {
          throw new MembershipError(error.grpcCode);
        }
        throw error;
      }
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const [roles, canManageRoles] = await Promise.all([
      listRoles(user.id, id),
      checkPermission(user.id, id, "org.roles.manage").catch(() => false),
    ]);
    return NextResponse.json({ roles, canManageRoles });
  } catch (error) {
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to fetch roles", details: error.message },
        { status: membershipErrorStatus(error) },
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
    const permissions = Array.isArray(body?.permissions)
      ? body.permissions.filter(
          (code: unknown): code is string => typeof code === "string" && code.trim().length > 0,
        )
      : null;

    if (!name || permissions === null) {
      return NextResponse.json(
        { error: "A role name and a list of permission codes are required" },
        { status: 400 },
      );
    }

    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const role = await createRole(user.id, id, { name, permissions });
    return NextResponse.json({ role }, { status: 201 });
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
        { error: "Failed to create role", details: error.message },
        { status: membershipErrorStatus(error) },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
