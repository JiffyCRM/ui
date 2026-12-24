import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { listMyOrganizations, listMembers, checkPermission, MembershipError } from "@/lib/membership";
import { resolveOrchestraAddr } from "@/lib/orchestra-addr";
import { getOrganizationMembersViaOrchestra, OrchestraError } from "@/lib/orchestra";
import { getUserProfile } from "@/lib/user";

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

    // Strangler branch: screen-level Orchestra RPC (gate + fan-out +
    // batched profiles inside Orchestra) when ORCHESTRA_ADDR is set;
    // the direct path below stays the default until migration ends.
    const orchestraAddr = resolveOrchestraAddr();
    if (orchestraAddr) {
      try {
        const data = await getOrganizationMembersViaOrchestra(orchestraAddr, user.id, id);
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

    const [members, canManageMembers, canAssignRoles] = await Promise.all([
      listMembers(user.id, id),
      checkPermission(user.id, id, "org.members.manage").catch(() => false),
      checkPermission(user.id, id, "org.roles.assign").catch(() => false),
    ]);

    // Resolve display names (and avatars) from the user service. Members
    // without a saved profile (or if that lookup fails) get a null name.
    const membersWithProfiles = await Promise.all(
      members.map(async (member) => {
        try {
          const profile = await getUserProfile(member.internal_id);
          return { ...member, name: profile.name || null, avatar_url: profile.avatar_url || null };
        } catch {
          return { ...member, name: null, avatar_url: null };
        }
      }),
    );

    return NextResponse.json({ members: membersWithProfiles, canManageMembers, canAssignRoles, currentUserId: user.id });
  } catch (error) {
    if (error instanceof MembershipError) {
      const status =
        error.grpcCode === grpc.status.UNAUTHENTICATED
          ? 401
          : error.grpcCode === grpc.status.PERMISSION_DENIED
            ? 403
            : 500;
      return NextResponse.json(
        { error: "Failed to fetch members", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
