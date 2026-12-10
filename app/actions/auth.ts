"use server";

import { redirect } from "next/navigation";

import { signIn, signOut } from "@/auth";

export async function signInWithGoogle() {
  if (!process.env.AUTH_GOOGLE_ID || !process.env.AUTH_GOOGLE_SECRET) {
    redirect("/login?error=google_not_configured");
  }

  await signIn("google", { redirectTo: "/organizations" });
}

export async function signInWithMicrosoft() {
  if (
    !process.env.AUTH_MICROSOFT_ENTRA_ID_ID ||
    !process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET
  ) {
    redirect("/login?error=microsoft_not_configured");
  }

  await signIn("microsoft-entra-id", { redirectTo: "/organizations" });
}

export async function signOutAction() {
  await signOut({ redirectTo: "/login" });
}
