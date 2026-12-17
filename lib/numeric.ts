/**
 * Keeps only a valid decimal number draft (optional leading minus, digits,
 * and at most one decimal point). Letters and other characters are ignored.
 */
export function sanitizeDecimalInput(raw: string): string {
  const normalized = raw.replace(/,/g, ".");
  let result = "";
  let hasDecimal = false;
  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    if (ch >= "0" && ch <= "9") {
      result += ch;
    } else if (ch === "-") {
      if (result === "") {
        result = "-";
      }
    } else if (ch === ".") {
      if (!hasDecimal) {
        if (result === "" || result === "-") {
          result += "0";
        }
        result += ".";
        hasDecimal = true;
      }
    }
  }
  return result;
}

export function stepNumericValue(value: string, delta: number): string {
  const parsed = value.trim() !== "" ? Number(value) : 0;
  const base = Number.isFinite(parsed) ? parsed : 0;
  const next = Math.round((base + delta) * 1e10) / 1e10;
  return String(next);
}

/** Keeps only characters that can appear in a phone number draft. */
export function sanitizePhoneInput(raw: string): string {
  return raw.replace(/[^\d+\-() ]/g, "");
}
