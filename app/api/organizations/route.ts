import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { listMyOrganizations, createOrganization, MembershipError } from "@/lib/membership";
import { resolveOrchestraAddr } from "@/lib/orchestra-addr";
import { createOrganizationWithDefaultsViaOrchestra, OrchestraError } from "@/lib/orchestra";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const response = await listMyOrganizations(user.id);
    return NextResponse.json({ organizations: response.organizations });
  } catch (error) {
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to fetch organizations", details: error.message },
        { status: error.grpcCode === 16 ? 401 : 500 },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const slug = typeof body?.slug === "string" ? body.slug.trim().toLowerCase() : "";
    const nameInput = typeof body?.name === "string" ? body.name.trim() : "";

    if (!slug) {
      return NextResponse.json({ error: "Slug is required" }, { status: 400 });
    }
    if (slug.length > 64 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
      return NextResponse.json(
        {
          error:
            "Slug must contain only lowercase letters, digits, and single hyphens (at most 64 characters)",
        },
        { status: 400 },
      );
    }
    if (nameInput.length > 100) {
      return NextResponse.json(
        { error: "Name must be at most 100 characters" },
        { status: 400 },
      );
    }

    // Display name is optional: it defaults to the slug.
    // Strangler branch: create + seed defaults through Orchestra when
    // ORCHESTRA_ADDR is set (seeded orgs gain platform default entities);
    // direct create below remains the default.
    const orchestraAddr = resolveOrchestraAddr();
    if (orchestraAddr) {
      try {
        const org = await createOrganizationWithDefaultsViaOrchestra(orchestraAddr, user.id, {
          name: nameInput || slug,
          slug,
        });
        return NextResponse.json(org);
      } catch (error) {
        if (error instanceof OrchestraError) {
          throw new MembershipError(error.grpcCode);
        }
        throw error;
      }
    }

    const org = await createOrganization(user.id, { name: nameInput || slug, slug });
    return NextResponse.json(org);
  } catch (error) {
    if (error instanceof MembershipError) {
      const status =
        error.grpcCode === 16
          ? 401
          : error.grpcCode === 6
            ? 409
            : error.grpcCode === 3
              ? 400
              : 500;
      return NextResponse.json(
        { error: "Failed to create organization", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}