import { NextRequest, NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import {
  getUserProfile,
  upsertUserProfile,
  deleteUserProfile,
  UserError,
} from "@/lib/user";

function errorResponse(error: unknown, fallback: string) {
  if (error instanceof UserError) {
    const status =
      error.grpcCode === grpc.status.UNAUTHENTICATED
        ? 401
        : error.grpcCode === grpc.status.INVALID_ARGUMENT
          ? 400
          : error.grpcCode === grpc.status.PERMISSION_DENIED
            ? 403
            : 500;
    return NextResponse.json({ error: fallback, details: error.message }, { status });
  }
  return NextResponse.json({ error: "Internal server error" }, { status: 500 });
}

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
      const profile = await getUserProfile(user.id);
      return NextResponse.json({ profile });
    } catch (error) {
      // No profile row yet (or soft-deleted): the settings form starts
      // empty and the first save creates it via UpsertUser.
      if (error instanceof UserError && error.grpcCode === grpc.status.NOT_FOUND) {
        return NextResponse.json({ profile: null });
      }
      throw error;
    }
  } catch (error) {
    return errorResponse(error, "Failed to fetch profile");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const avatarUrl = typeof body?.avatar_url === "string" ? body.avatar_url.trim() : "";

    if (!name || name.length > 100) {
      return NextResponse.json(
        { error: "Name is required and must be at most 100 characters" },
        { status: 400 },
      );
    }
    if (avatarUrl.length > 2048) {
      return NextResponse.json(
        { error: "Avatar URL must be at most 2048 characters" },
        { status: 400 },
      );
    }

    const profile = await upsertUserProfile(user.id, {
      name,
      avatar_url: avatarUrl,
    });
    return NextResponse.json({ profile });
  } catch (error) {
    return errorResponse(error, "Failed to save profile");
  }
}

export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await deleteUserProfile(user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    // Deleting an already-missing profile reaches the goal state.
    if (error instanceof UserError && error.grpcCode === grpc.status.NOT_FOUND) {
      return NextResponse.json({ ok: true });
    }
    return errorResponse(error, "Failed to delete profile");
  }
}
