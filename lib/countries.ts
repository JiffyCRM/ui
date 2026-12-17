import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
} from "libphonenumber-js";

/**
 * Country calling-code data sourced from libphonenumber-js metadata instead
 * of a hardcoded list, so dial codes and the supported set stay current with
 * the library. Country names come from the runtime's Intl region data.
 */
export interface Country {
  /** ISO 3166-1 alpha-2 code, e.g. "EG". */
  code: string;
  /** English region name, e.g. "Egypt". */
  name: string;
  /** E.164 country calling code, e.g. "+20". */
  dial: string;
}

const regionNames = new Intl.DisplayNames(["en"], { type: "region" });

/** Emoji flag for an ISO 3166-1 alpha-2 code (regional indicator symbols). */
function flagEmoji(code: string): string {
  return String.fromCodePoint(
    ...[...code.toUpperCase()].map((char) => 0x1f1e6 + char.charCodeAt(0) - 65),
  );
}

const COUNTRIES: Country[] = getCountries()
  .map((code) => ({
    code,
    name: regionNames.of(code) ?? code,
    dial: `+${getCountryCallingCode(code)}`,
  }))
  .sort((a, b) => a.name.localeCompare(b.name));

export { COUNTRIES };

export const DEFAULT_COUNTRY_CODE = "US";

/** Select options: "🇪🇬 Egypt (+20)" — flag, name, and dial code. */
export const COUNTRY_ITEMS = COUNTRIES.map((country) => ({
  value: country.code,
  label: `${flagEmoji(country.code)} ${country.name} (${country.dial})`,
}));

/** E.164 dial code for a country, falling back to the default for unknowns. */
export function dialCodeFor(countryCode: string): string {
  if (isSupportedCountry(countryCode)) {
    return `+${getCountryCallingCode(countryCode)}`;
  }
  return COUNTRIES.find((country) => country.code === DEFAULT_COUNTRY_CODE)?.dial ?? "+1";
}