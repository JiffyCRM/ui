import "server-only";

import { callOrchestra, ensureUserViaOrchestra, listProvidersViaOrchestra } from "./orchestra";
import { resolveOrchestraAddr } from "./orchestra-addr";

type GetOrCreateRequest = {
  provider: string;
  providerSubject: string;
  email: string;
  name?: string;
  avatarUrl?: string;
};

export type ProviderAccount = {
  id: string;
  provider: string;
  created_at: string;
};

export class IdentityLinkError extends Error {
  readonly grpcCode: number;
  readonly detail?: string;

  constructor(grpcCode: number, detail?: string) {
    super(
      detail
        ? `identity-link request failed with gRPC code ${grpcCode}: ${detail}`
        : `identity-link request failed with gRPC code ${grpcCode}`,
    );
    this.name = "IdentityLinkError";
    this.grpcCode = grpcCode;
    this.detail = detail;
  }
}

function mapIdentityLinkError(grpcCode: number, detail?: string): IdentityLinkError {
  return new IdentityLinkError(grpcCode, detail);
}

/**
 * Sign-in workflow through Orchestra: resolve-or-create identity and create
 * the profile from the OAuth name/avatar only when none exists.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function getOrCreateUser(input: GetOrCreateRequest): Promise<{ id: string }> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => ensureUserViaOrchestra(addr, input),
    mapIdentityLinkError,
  ).then((ensured) => ({ id: ensured.userId }));
}

/**
 * List the OAuth provider accounts linked to a user through Orchestra.
 * Requires ORCHESTRA_ADDR to be set.
 */
export async function listProviders(userId: string): Promise<ProviderAccount[]> {
  return callOrchestra(
    resolveOrchestraAddr(),
    (addr) => listProvidersViaOrchestra(addr, userId),
    mapIdentityLinkError,
  );
}
