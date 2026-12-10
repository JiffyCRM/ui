import { NextResponse } from "next/server";
import * as grpc from "@grpc/grpc-js";

import { getCurrentUser } from "@/lib/auth/session";
import { listProviders, IdentityLinkError } from "@/lib/identity-link";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const providers = await listProviders(user.id);
    return NextResponse.json({ providers });
  } catch (error) {
    if (error instanceof IdentityLinkError) {
      return NextResponse.json(
        { error: "Failed to fetch sign-in methods", details: error.message },
        { status: error.grpcCode === grpc.status.UNAUTHENTICATED ? 401 : 500 },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
