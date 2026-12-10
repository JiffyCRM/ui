import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { listMyOrganizations, listRoles, MembershipError } from "@/lib/membership";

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
    const response = await listMyOrganizations(user.id);
    const organization = response.organizations.find((org) => org.organization_id === id);

    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const roles = await listRoles(user.id, id);
    return NextResponse.json({ roles });
  } catch (error) {
    if (error instanceof MembershipError) {
      const status =
        error.grpcCode === grpc.status.UNAUTHENTICATED
          ? 401
          : error.grpcCode === grpc.status.PERMISSION_DENIED
            ? 403
            : 500;
      return NextResponse.json(
        { error: "Failed to fetch roles", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
