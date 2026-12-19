import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  listMyOrganizations,
  getEffectivePermissions,
  listRoles,
  MembershipError,
} from "@/lib/membership";
import { getUserProfile } from "@/lib/user";
import { getOrganizationEntitiesJson } from "@/lib/entity";
import { listLogs, LogError, type LogFilter } from "@/lib/log";
import { renderEntry } from "@/lib/log-render";

/** Map a gRPC code to the BFF status used by the other org routes. */
function errorStatus(code: grpc.status): number {
  switch (code) {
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

/** Parse the ?filters= JSON array into log filters; null when malformed. */
function parseFilters(raw: string | null): LogFilter[] | null {
  if (!raw) {
    return [];
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return null;
    }
    const filters: LogFilter[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== "object") {
        return null;
      }
      const { field, op, value } = entry as Record<string, unknown>;
      if (typeof field !== "string" || !field || typeof op !== "string" || !op) {
        return null;
      }
      filters.push({ field, op, ...(value !== undefined ? { value } : {}) });
    }
    return filters;
  } catch {
    return null;
  }
}

/**
 * List the organization audit log: newest first by default, with server-side
 * name resolution (user profiles, entity schema, roles) and deleted-subject
 * fallbacks. Full UUIDs are exposed only via `ids` (title/hover); the log
 * service still enforces log.read.
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const searchParams = request.nextUrl.searchParams;

    const filters = parseFilters(searchParams.get("filters"));
    if (filters === null) {
      return NextResponse.json({ error: "Invalid filters parameter" }, { status: 400 });
    }

    const sortDirection = searchParams.get("sort");
    if (sortDirection !== null && sortDirection !== "asc" && sortDirection !== "desc") {
      return NextResponse.json({ error: "Invalid sort parameter" }, { status: 400 });
    }

    const parsedLimit = Number(searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(parsedLimit)
      ? Math.min(200, Math.max(1, Math.trunc(parsedLimit)))
      : 50;
    const parsedOffset = Number(searchParams.get("offset") ?? "0");
    const offset = Number.isFinite(parsedOffset)
      ? Math.max(0, Math.trunc(parsedOffset))
      : 0;

    const organizations = await listMyOrganizations(user.id);
    const organization = organizations.organizations.find((org) => org.organization_id === id);
    if (!organization) {
      return NextResponse.json({ error: "Organization not found" }, { status: 404 });
    }

    const result = await listLogs(user.id, id, {
      filters,
      sortDirection: sortDirection ?? "desc",
      limit,
      offset,
    });

    // Collect distinct user IDs first, then resolve all names concurrently:
    // one entity-schema call, one role call, and parallel profile lookups.
    // Every call is best-effort; failures degrade to deleted-subject labels.
    const userIds = new Set<string>();
    for (const entry of result.entries) {
      if (entry.actor_id) {
        userIds.add(entry.actor_id);
      }
      for (const target of entry.target_user_ids) {
        userIds.add(target);
      }
    }

    // The user lookups run in the background (already fired) while the
    // entity-schema and role calls resolve; all three overlap.
    const userNames = new Map<string, string>();
    const userNamesReady = Promise.all(
      [...userIds].map(async (userId) => {
        try {
          const profile = await getUserProfile(userId);
          if (profile.name) {
            userNames.set(userId, profile.name);
          }
        } catch {
          // Deleted/missing profile or failed lookup: keep the fallback label.
        }
      }),
    );

    const [entityNames, roleNames] = await Promise.all([
      getOrganizationEntitiesJson(user.id, id).catch(() => null),
      listRoles(user.id, id).catch(() => []),
    ]);
    await userNamesReady;

    const entityDisplayNames = new Map<string, string>();
    const fieldDisplayNames = new Map<string, string>();
    for (const item of entityNames?.entities ?? []) {
      entityDisplayNames.set(item.id, item.display_name || item.name);
      for (const field of item.fields) {
        fieldDisplayNames.set(field.id, field.display_name || field.name);
      }
    }

    const roleNamesById = new Map<string, string>();
    for (const role of roleNames) {
      roleNamesById.set(role.role_id, role.name);
    }

    const entries = result.entries.map((entry) =>
      renderEntry(
        entry,
        (userId) => userNames.get(userId) ?? null,
        // One resolver serves both subjects; entity and field UUID namespaces
        // never overlap, so lookup order is irrelevant.
        (subjectId) =>
          entityDisplayNames.get(subjectId) ?? fieldDisplayNames.get(subjectId) ?? null,
        (roleId) => roleNamesById.get(roleId) ?? null,
      ),
    );

    // Best-effort capability flag; the log service enforces log.read anyway.
    const canReadLogs = await getEffectivePermissions(user.id, id)
      .then((codes) => codes.includes("log.read"))
      .catch(() => false);

    return NextResponse.json({
      entries,
      totalCount: result.total_count,
      canReadLogs,
    });
  } catch (error) {
    if (error instanceof LogError || error instanceof MembershipError) {
      const status = errorStatus(error.grpcCode);
      return NextResponse.json(
        { error: "Failed to fetch audit log", details: error.message },
        { status },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
