/**
 * Resolve the Orchestra gRPC address from the environment.
 *
 * Orchestra is the single backend entry point for the UI. When ORCHESTRA_ADDR
 * is unset, it defaults to localhost:50061 (the local dev Orchestra address).
 * There is no fallback to direct domain-service clients — Orchestra is the
 * only backend path.
 *
 * Pure helper (no server-only import) so it is unit-testable with tsx.
 */

/**
 * Inputs: an env-like record (defaults to process.env).
 * Outputs: the trimmed Orchestra address with a localhost host rewritten
 * to 127.0.0.1, defaulting to localhost:50061 when ORCHESTRA_ADDR is unset.
 */
export function resolveOrchestraAddr(
  env: Record<string, string | undefined> = process.env,
): string {
  const raw = env.ORCHESTRA_ADDR?.trim();
  if (!raw) {
    return "localhost:50061";
  }
  return raw.replace(/^localhost:/, "127.0.0.1:");
}
