import assert from "node:assert/strict";
import test from "node:test";

import { getDevAuthEnvWarnings } from "./dev-env-warnings";

test("warns when AUTH_SECRET and both providers are missing", () => {
  const warnings = getDevAuthEnvWarnings({});

  assert.ok(warnings.some((warning) => warning.includes("AUTH_SECRET")));
  assert.ok(
    warnings.some((warning) => warning.includes("no OAuth provider")),
  );
});

test("reports no warnings with AUTH_SECRET and one complete provider pair", () => {
  assert.deepEqual(
    getDevAuthEnvWarnings({
      AUTH_SECRET: "secret",
      AUTH_GOOGLE_ID: "google-id",
      AUTH_GOOGLE_SECRET: "google-secret",
    }),
    [],
  );

  assert.deepEqual(
    getDevAuthEnvWarnings({
      AUTH_SECRET: "secret",
      AUTH_MICROSOFT_ENTRA_ID_ID: "microsoft-id",
      AUTH_MICROSOFT_ENTRA_ID_SECRET: "microsoft-secret",
    }),
    [],
  );
});

test("names the missing half of a partially configured provider pair", () => {
  const googleWarnings = getDevAuthEnvWarnings({
    AUTH_SECRET: "secret",
    AUTH_GOOGLE_ID: "google-id",
  });
  assert.ok(
    googleWarnings.some((warning) =>
      warning.includes("missing AUTH_GOOGLE_SECRET"),
    ),
  );

  const microsoftWarnings = getDevAuthEnvWarnings({
    AUTH_SECRET: "secret",
    AUTH_MICROSOFT_ENTRA_ID_SECRET: "microsoft-secret",
  });
  assert.ok(
    microsoftWarnings.some((warning) =>
      warning.includes("missing AUTH_MICROSOFT_ENTRA_ID_ID"),
    ),
  );
});

test("treats blank values as missing", () => {
  const warnings = getDevAuthEnvWarnings({
    AUTH_SECRET: "  ",
    AUTH_GOOGLE_ID: "",
    AUTH_GOOGLE_SECRET: "google-secret",
  });

  assert.ok(warnings.some((warning) => warning.includes("AUTH_SECRET")));
  assert.ok(
    warnings.some((warning) => warning.includes("missing AUTH_GOOGLE_ID")),
  );
});
