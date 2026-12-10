import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import * as crypto from "node:crypto";

import { completeAuth } from "@/lib/email-client";
import {
  OUTCOME_TYPE_ACCESS_DENIED,
  OUTCOME_TYPE_ERROR,
  OUTCOME_TYPE_SUCCESS,
} from "@/lib/email-client";
import { getCurrentUser } from "@/lib/auth/session";

const OUTCOME_TYPE_UNSPECIFIED = 0;

function mapOutcomeTypeFromQuery(
  code: string | null,
  error: string | null,
  outcomeType: string | null,
): number {
  if (outcomeType) {
    switch (outcomeType) {
      case "success":
        return OUTCOME_TYPE_SUCCESS;
      case "access_denied":
        return OUTCOME_TYPE_ACCESS_DENIED;
      case "error":
        return OUTCOME_TYPE_ERROR;
      default:
        return OUTCOME_TYPE_UNSPECIFIED;
    }
  }

  if (code) {
    return OUTCOME_TYPE_SUCCESS;
  }

  if (error === "access_denied") {
    return OUTCOME_TYPE_ACCESS_DENIED;
  }

  if (error) {
    return OUTCOME_TYPE_ERROR;
  }

  return OUTCOME_TYPE_UNSPECIFIED;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const state = searchParams.get("state");
  const code = searchParams.get("code");
  const error = searchParams.get("error");
  const outcomeTypeParam = searchParams.get("outcome_type");

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!state) {
    return NextResponse.redirect(
      new URL("/gmail/connect?error=missing_state", request.url),
    );
  }

  // Parse flow_id from state (format: flow_id.entropy)
  const stateParts = state.split(".");
  const flowId = stateParts[0];
  if (!flowId) {
    return NextResponse.redirect(
      new URL("/gmail/connect?error=invalid_state", request.url),
    );
  }

  // Read per-flow nonce cookie
  const cookieStore = await cookies();
  const nonceCookie = cookieStore.get(`gmail_oauth_nonce_${flowId}`);
  if (!nonceCookie) {
    return NextResponse.redirect(
      new URL("/gmail/connect?error=missing_nonce", request.url),
    );
  }
  const nonceBytes = Buffer.from(nonceCookie.value, "base64url");

  const nonceHash = crypto.createHash("sha256").update(nonceBytes).digest();

  const outcomeType = mapOutcomeTypeFromQuery(
    code,
    error,
    outcomeTypeParam,
  );

  let result;
  try {
    result = await completeAuth(
      Buffer.from(state, "utf8"),
      nonceHash,
      code ?? undefined,
      outcomeType,
    );
  } catch (err) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    return NextResponse.redirect(
      new URL(
        `/gmail/connect?error=complete_failed&message=${encodeURIComponent(errorMessage)}`,
        request.url,
      ),
    );
  }

  // Clear nonce cookie after use (single-use)
  cookieStore.delete(`gmail_oauth_nonce_${flowId}`);

  // Redirect based on outcome
  if (outcomeType === OUTCOME_TYPE_SUCCESS && result.mailboxId) {
    return NextResponse.redirect(new URL("/organizations", request.url));
  }

  return NextResponse.redirect(
    new URL(
      `/gmail/connect?error=auth_failed&provider=${encodeURIComponent(result.provider)}`,
      request.url,
    ),
  );
}
