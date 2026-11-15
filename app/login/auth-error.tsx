"use client";

import { useSearchParams } from "next/navigation";
import { AlertCircle } from "lucide-react";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@/components/ui/alert";

const errorMessages: Record<string, string> = {
  google_not_configured: "Google sign-in is not configured for this deployment.",
  microsoft_not_configured:
    "Microsoft Entra ID sign-in is not configured for this deployment.",
  AccessDenied:
    "We could not verify your account. Contact your administrator if this continues.",
  Configuration:
    "Authentication is not configured correctly. Contact your administrator.",
  Verification:
    "That sign-in link is no longer valid. Please try signing in again.",
};

export function LoginError() {
  const error = useSearchParams().get("error");
  if (!error) {
    return null;
  }

  return (
    <Alert variant="destructive">
      <AlertCircle />
      <AlertTitle>Sign-in failed</AlertTitle>
      <AlertDescription>
        {errorMessages[error] ?? "Sign-in could not be completed. Please try again."}
      </AlertDescription>
    </Alert>
  );
}
