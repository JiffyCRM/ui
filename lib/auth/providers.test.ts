import assert from "node:assert/strict";
import test from "node:test";

import {
  GOOGLE_PROVIDER_ID,
  IdentityResolutionError,
  MICROSOFT_PROVIDER_ID,
  parseAllowedMicrosoftTenantIDs,
  resolveProviderIdentity,
} from "./providers";

function hasCode(code: string) {
  return (error: unknown) =>
    error instanceof IdentityResolutionError && error.code === code;
}

test("resolves a verified Google identity", () => {
  const identity = resolveProviderIdentity({
    provider: GOOGLE_PROVIDER_ID,
    providerAccountId: "google-subject-123",
    profile: {
      email: " User@Example.com ",
      email_verified: true,
    },
    allowedMicrosoftTenantIDs: [],
  });

  assert.deepEqual(identity, {
    provider: "google",
    providerSubject: "google-subject-123",
    email: "User@Example.com",
  });
});

test("rejects an unverified Google email", () => {
  assert.throws(
    () =>
      resolveProviderIdentity({
        provider: GOOGLE_PROVIDER_ID,
        providerAccountId: "google-subject-123",
        profile: { email: "user@example.com", email_verified: false },
        allowedMicrosoftTenantIDs: [],
      }),
    hasCode("unverified_google_email"),
  );
});

test("rejects a Google identity without a subject", () => {
  assert.throws(
    () =>
      resolveProviderIdentity({
        provider: GOOGLE_PROVIDER_ID,
        providerAccountId: "",
        profile: { email: "user@example.com", email_verified: true },
        allowedMicrosoftTenantIDs: [],
      }),
    hasCode("missing_provider_subject"),
  );
});

test("builds a tenant-scoped Microsoft subject", () => {
  const identity = resolveProviderIdentity({
    provider: MICROSOFT_PROVIDER_ID,
    providerAccountId: "ignored-sub",
    profile: {
      email: "person@contoso.com",
      tid: "11111111-1111-1111-1111-111111111111",
      oid: "22222222-2222-2222-2222-222222222222",
    },
    allowedMicrosoftTenantIDs: [],
  });

  assert.deepEqual(identity, {
    provider: "microsoft-entra-id",
    providerSubject:
      "11111111-1111-1111-1111-111111111111:22222222-2222-2222-2222-222222222222",
    email: "person@contoso.com",
    microsoftTenantID: "11111111-1111-1111-1111-111111111111",
  });
});

test("matches allowed Microsoft tenants case-insensitively", () => {
  const identity = resolveProviderIdentity({
    provider: MICROSOFT_PROVIDER_ID,
    profile: {
      email: "person@contoso.com",
      tid: "AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA",
      oid: "BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB",
    },
    allowedMicrosoftTenantIDs: ["aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"],
  });

  assert.equal(identity.microsoftTenantID, "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa");
});

test("rejects a Microsoft tenant outside the allowlist", () => {
  assert.throws(
    () =>
      resolveProviderIdentity({
        provider: MICROSOFT_PROVIDER_ID,
        profile: {
          email: "person@contoso.com",
          tid: "11111111-1111-1111-1111-111111111111",
          oid: "22222222-2222-2222-2222-222222222222",
        },
        allowedMicrosoftTenantIDs: ["33333333-3333-3333-3333-333333333333"],
      }),
    hasCode("microsoft_tenant_not_allowed"),
  );
});

test("rejects a Microsoft identity without tenant or object id", () => {
  assert.throws(
    () =>
      resolveProviderIdentity({
        provider: MICROSOFT_PROVIDER_ID,
        profile: {
          email: "person@contoso.com",
          tid: "11111111-1111-1111-1111-111111111111",
        },
        allowedMicrosoftTenantIDs: [],
      }),
    hasCode("missing_provider_subject"),
  );
});

test("rejects identities without an email", () => {
  assert.throws(
    () =>
      resolveProviderIdentity({
        provider: GOOGLE_PROVIDER_ID,
        providerAccountId: "google-subject-123",
        profile: { email: "   ", email_verified: true },
        allowedMicrosoftTenantIDs: [],
      }),
    hasCode("missing_email"),
  );
});

test("rejects unsupported providers", () => {
  assert.throws(
    () =>
      resolveProviderIdentity({
        provider: "github",
        providerAccountId: "github-subject",
        profile: { email: "user@example.com" },
        allowedMicrosoftTenantIDs: [],
      }),
    hasCode("unsupported_provider"),
  );
});

test("parses and normalizes the tenant allowlist", () => {
  assert.deepEqual(
    parseAllowedMicrosoftTenantIDs(
      " AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA, bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb, ",
    ),
    [
      "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
      "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
    ],
  );
  assert.deepEqual(parseAllowedMicrosoftTenantIDs(undefined), []);
});
