import * as crypto from "node:crypto";

const COOKIE_NAME_PREFIX = "gmail_oauth_nonce_";
const COOKIE_MAX_AGE_SECONDS = 600; // 10 minutes

export function cookieName(flowId: string): string {
  return `${COOKIE_NAME_PREFIX}${flowId}`;
}

export function createNonceCookieValue(nonce: Uint8Array): string {
  return Buffer.from(nonce).toString("base64url");
}

export function computeNonceHash(nonce: Uint8Array): Uint8Array {
  return crypto.createHash("sha256").update(nonce).digest();
}

export function serializeNonceCookie(
  flowId: string,
  nonce: Uint8Array,
): string {
  const value = createNonceCookieValue(nonce);
  return `${cookieName(flowId)}=${value}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${COOKIE_MAX_AGE_SECONDS}`;
}

export function clearNonceCookie(flowId: string): string {
  return `${cookieName(flowId)}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}

export function readNonceCookie(
  flowId: string,
  cookieHeader: string | string[] | undefined,
): Uint8Array | null {
  if (!cookieHeader) {
    return null;
  }

  const cookies = Array.isArray(cookieHeader) ? cookieHeader : [cookieHeader];
  const name = cookieName(flowId) + "=";

  for (const cookie of cookies) {
    const parts = cookie.split(";");
    for (const part of parts) {
      const trimmed = part.trim();
      if (trimmed.startsWith(name)) {
        const value = trimmed.slice(name.length);
        try {
          return Buffer.from(value, "base64url");
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}
