type EnvReader = Record<string, string | undefined>;

function isSet(env: EnvReader, name: string): boolean {
  return Boolean(env[name]?.trim());
}

/**
 * Dev-only diagnostics for the auth environment. Returns human-readable
 * warnings naming the missing variables (never their values). A provider
 * pair only counts as configured when both halves are set, mirroring the
 * checks in `auth.ts` and `app/actions/auth.ts`.
 */
export function getDevAuthEnvWarnings(env: EnvReader): string[] {
  const warnings: string[] = [];

  if (!isSet(env, "AUTH_SECRET")) {
    warnings.push("AUTH_SECRET is not set (Auth.js sessions require it)");
  }

  const googleConfigured =
    isSet(env, "AUTH_GOOGLE_ID") && isSet(env, "AUTH_GOOGLE_SECRET");
  if (isSet(env, "AUTH_GOOGLE_ID") !== isSet(env, "AUTH_GOOGLE_SECRET")) {
    const missing = isSet(env, "AUTH_GOOGLE_ID")
      ? "AUTH_GOOGLE_SECRET"
      : "AUTH_GOOGLE_ID";
    warnings.push(
      `Google sign-in is only partially configured (missing ${missing})`,
    );
  }

  const microsoftConfigured =
    isSet(env, "AUTH_MICROSOFT_ENTRA_ID_ID") &&
    isSet(env, "AUTH_MICROSOFT_ENTRA_ID_SECRET");
  if (
    isSet(env, "AUTH_MICROSOFT_ENTRA_ID_ID") !==
    isSet(env, "AUTH_MICROSOFT_ENTRA_ID_SECRET")
  ) {
    const missing = isSet(env, "AUTH_MICROSOFT_ENTRA_ID_ID")
      ? "AUTH_MICROSOFT_ENTRA_ID_SECRET"
      : "AUTH_MICROSOFT_ENTRA_ID_ID";
    warnings.push(
      `Microsoft Entra ID sign-in is only partially configured (missing ${missing})`,
    );
  }

  if (!googleConfigured && !microsoftConfigured) {
    warnings.push("no OAuth provider is configured (Google or Microsoft)");
  }

  return warnings;
}
