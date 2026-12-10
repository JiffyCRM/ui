import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { acceptInvitation, MembershipError } from "@/lib/membership";

export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { token, email } = body;

    if (!token || typeof token !== "string") {
      return NextResponse.json({ error: "Invitation token is required" }, { status: 400 });
    }

    if (!email || typeof email !== "string") {
      return NextResponse.json({ error: "Email is required" }, { status: 400 });
    }

    const member = await acceptInvitation(user.id, { token, email });
    return NextResponse.json(member);
  } catch (error) {
    if (error instanceof MembershipError) {
      return NextResponse.json(
        { error: "Failed to join organization", details: error.message },
        { status: error.grpcCode === 16 ? 401 : 500 },
      );
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}