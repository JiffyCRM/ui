import assert from "node:assert/strict";
import test from "node:test";

import { COUNTRIES, COUNTRY_ITEMS, DEFAULT_COUNTRY_CODE, dialCodeFor } from "./countries";

test("countries: Egypt is present with its dial code and flag", () => {
  const egypt = COUNTRIES.find((country) => country.code === "EG");
  assert.ok(egypt, "Egypt should be in the country list");
  assert.equal(egypt.name, "Egypt");
  assert.equal(egypt.dial, "+20");

  const item = COUNTRY_ITEMS.find((entry) => entry.value === "EG");
  assert.ok(item, "Egypt should be a select option");
  assert.equal(item.label, "🇪🇬 Egypt (+20)");
});

test("countries: every dial code is a valid E.164 prefix", () => {
  for (const country of COUNTRIES) {
    assert.match(
      country.dial,
      /^\+\d{1,4}$/,
      `${country.code} has an invalid dial code`,
    );
  }
});

test("countries: countries are sorted by name", () => {
  const names = COUNTRIES.map((country) => country.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});

test("countries: dialCodeFor falls back to the default for unknown codes", () => {
  assert.equal(dialCodeFor("EG"), "+20");
  assert.equal(dialCodeFor("ZZ"), dialCodeFor(DEFAULT_COUNTRY_CODE));
});