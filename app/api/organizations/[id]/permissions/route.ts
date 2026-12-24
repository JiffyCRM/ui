import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  listMyOrganizations,
  listPermissions,
  getEffectivePermissions,
  MembershipError,
} from "@/lib/membership";
import { resolveOrchestraAddr } from "@/lib/orchestra-addr";
import { getOrganizationPermissionsViaOrchestra, OrchestraError } from "@/lib/orchestra";

/**
 * The full permission catalogue (code + description) for the create-role
 * picker, plus the caller's effective permission codes so the UI can
 * disable permissions the caller may not grant.
 */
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
        const data = await getOrganizationPermissionsViaOrchestra(orchestraAddr, user.id, id);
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

    const [permissions, effectivePermissions] = await Promise.all([
      listPermissions(user.id, id),
      // Best-effort: if this fails the picker enables everything and the
      // membership service still enforces the grant-subset rule on create.
      getEffectivePermissions(user.id, id).catch(() => null),
    ]);

    return NextResponse.json({ permissions, effectivePermissions });
  } catch (error) {
    if (error instanceof MembershipError) {
      const status =
        error.grpcCode === grpc.status.UNAUTHENTICATED
          ? 401
          : error.grpcCode === grpc.status.PERMISSION_DENIED
            ? 403
            : 500;
      return NextResponse.json(
        { error: "Failed to fetch permissions", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
