import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { getOrganizationEntitiesJson, EntityError } from "@/lib/entity";
import { listMyOrganizations, MembershipError } from "@/lib/membership";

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

    const { entities: entitiesWithFields, json } = await getOrganizationEntitiesJson(user.id, id);

    // The backend JSON is the full protojson payload (including created_by
    // internal IDs); strip those before exposing it to the browser.
    let sanitizedJson = "";
    if (json) {
      try {
        const parsed = JSON.parse(json) as {
          entities?: { entity?: Record<string, unknown>; fields?: Record<string, unknown>[] }[];
        };
        for (const item of parsed.entities ?? []) {
          delete item.entity?.createdBy;
          for (const field of item.fields ?? []) {
            delete field.createdBy;
          }
        }
        sanitizedJson = JSON.stringify(parsed);
      } catch {
        sanitizedJson = "";
      }
    }

    return NextResponse.json({ entities: entitiesWithFields, json: sanitizedJson });
  } catch (error) {
    if (error instanceof EntityError || error instanceof MembershipError) {
      const status =
        error.grpcCode === grpc.status.UNAUTHENTICATED
          ? 401
          : error.grpcCode === grpc.status.PERMISSION_DENIED
            ? 403
            : error.grpcCode === grpc.status.NOT_FOUND
              ? 404
              : 500;
      return NextResponse.json(
        { error: "Failed to fetch entities", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
