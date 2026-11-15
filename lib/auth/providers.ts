export const GOOGLE_PROVIDER_ID = "google";
export const MICROSOFT_PROVIDER_ID = "microsoft-entra-id";

export type ProviderProfile = {
  email?: string | null;
  email_verified?: boolean | null;
  tid?: string;
  oid?: string;
};

export type ProviderIdentityInput = {
  provider: string;
  providerAccountId?: string | null;
  profile: ProviderProfile;
  allowedMicrosoftTenantIDs: readonly string[];
};

export type ResolvedProviderIdentity = {
  provider: string;
  providerSubject: string;
  email: string;
  microsoftTenantID?: string;
};

export type IdentityResolutionErrorCode =
  | "unsupported_provider"
  | "missing_email"
  | "unverified_google_email"
  | "missing_provider_subject"
  | "microsoft_tenant_not_allowed";

export class IdentityResolutionError extends Error {
  readonly code: IdentityResolutionErrorCode;

  constructor(code: IdentityResolutionErrorCode, message: string) {
    super(message);
    this.name = "IdentityResolutionError";
    this.code = code;
  }
}

export function parseAllowedMicrosoftTenantIDs(raw: string | undefined): string[] {
  if (!raw) {
    return [];
  }

  return [
    ...new Set(
      raw
        .split(",")
        .map((value) => value.trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
}

export function resolveProviderIdentity(input: ProviderIdentityInput): ResolvedProviderIdentity {
  if (input.provider !== GOOGLE_PROVIDER_ID && input.provider !== MICROSOFT_PROVIDER_ID) {
    throw new IdentityResolutionError("unsupported_provider", "Unsupported identity provider");
  }

  const email = input.profile.email?.trim();
  if (!email) {
    throw new IdentityResolutionError("missing_email", "Provider did not return an email");
  }

  if (input.provider === GOOGLE_PROVIDER_ID) {
    const providerSubject = input.providerAccountId?.trim();
    if (!providerSubject) {
      throw new IdentityResolutionError(
        "missing_provider_subject",
        "Google did not return a subject",
      );
    }
    if (input.profile.email_verified !== true) {
      throw new IdentityResolutionError(
        "unverified_google_email",
        "Google email is not verified",
      );
    }

    return {
      provider: GOOGLE_PROVIDER_ID,
      providerSubject,
      email,
    };
  }

  const tenantID = input.profile.tid?.trim().toLowerCase();
  const objectID = input.profile.oid?.trim().toLowerCase();
  if (!tenantID || !objectID) {
    throw new IdentityResolutionError(
      "missing_provider_subject",
      "Microsoft Entra ID did not return tenant and object identifiers",
    );
  }
  if (
    input.allowedMicrosoftTenantIDs.length > 0 &&
    !input.allowedMicrosoftTenantIDs.includes(tenantID)
  ) {
    throw new IdentityResolutionError(
      "microsoft_tenant_not_allowed",
      "Microsoft Entra tenant is not allowed",
    );
  }

  return {
    provider: MICROSOFT_PROVIDER_ID,
    providerSubject: `${tenantID}:${objectID}`,
    email,
    microsoftTenantID: tenantID,
  };
}
