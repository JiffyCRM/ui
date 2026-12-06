"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import * as crypto from "node:crypto";

import { createAuthRequest } from "@/lib/email-client";
import { createNonceCookieValue } from "@/lib/nonce-cookie";
import { getCurrentUser } from "@/lib/auth/session";

export async function connectGmail(formData: FormData) {
  const organizationId = formData.get("organization_id");

  if (typeof organizationId !== "string" || !organizationId.trim()) {
    redirect("/gmail/connect?error=missing_organization");
  }

  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }

  // Generate cryptographically random nonce (32 bytes)
  const nonce = crypto.randomBytes(32);
  const nonceHash = crypto.createHash("sha256").update(nonce).digest();

  // Call Email Service CreateAuthRequest via gRPC
  let result;
  try {
    result = await createAuthRequest(organizationId.trim(), nonceHash);
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    redirect(
      `/gmail/connect?error=init_failed&message=${encodeURIComponent(errorMessage)}`,
    );
  }

  // Set per-flow nonce cookie (HttpOnly, Secure, SameSite=Lax, max-age 600s)
  const cookieStore = await cookies();
  cookieStore.set({
    name: `gmail_oauth_nonce_${result.flowId}`,
    value: createNonceCookieValue(nonce),
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: 600,
  });

  redirect(result.authUrl);
}
