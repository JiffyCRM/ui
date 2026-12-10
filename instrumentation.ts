import { getDevAuthEnvWarnings } from "@/lib/auth/dev-env-warnings";

/**
 * Runs once when the server starts. In development, warn loudly if the
 * auth environment is incomplete — the usual cause is a plain
 * `npm run dev`, which receives no Infisical secrets, so OAuth providers
 * silently fail with "not configured" errors at sign-in time.
 */
export function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }
  if (process.env.NODE_ENV !== "development") {
    return;
  }

  const warnings = getDevAuthEnvWarnings(process.env);
  if (warnings.length === 0) {
    return;
  }

  console.warn(
    [
      "[auth][dev] Incomplete auth environment:",
      ...warnings.map((warning) => `  - ${warning}`),
      "  Hint: start the dev server with `make dev` (or `infisical secrets-manager run --env=dev -- npm run dev`) so Infisical injects AUTH_* secrets. A plain `npm run dev` has none of them.",
    ].join("\n"),
  );
}
