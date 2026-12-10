import * as crypto from "node:crypto";

const PRIVATE_KEY_ENV = "UI_EMAIL_SIGNING_PRIVATE_KEY";

const ISSUER = "jiffycrm-ui";
const AUDIENCE = "jiffycrm-email";
const MAX_LIFETIME_SECONDS = 300;

type TokenInfo = {
	access_token: string;
	refresh_token: string;
	expiry: Date;
	token_type: string;
};

/**
 * Signs a JWT assertion for the Email service gRPC authorization.
 *
 * The assertion is a compact JWS (JSON Web Signature) with three
 * base64url-encoded segments: header.payload.signature.
 *
 * The Ed25519 private key is read from the UI_EMAIL_SIGNING_PRIVATE_KEY
 * environment variable as a Base64-encoded PKCS#8 PEM document.
 *
 * NOTE: This module must only be imported from server-side code. It reads
 * environment variables and uses Node.js crypto APIs that are not available
 * in the browser. Do not import from client components.
 */
export class EmailSigner {
	private readonly privateKey: crypto.KeyObject;

	constructor() {
		const raw = process.env[PRIVATE_KEY_ENV];
		if (!raw) {
			throw new Error(
				`${PRIVATE_KEY_ENV} is required for email signer`,
			);
		}

		let pemString: string;
		try {
			const pemBuffer = Buffer.from(raw, "base64");
			pemString = pemBuffer.toString("utf8");
		} catch {
			throw new Error(
				`${PRIVATE_KEY_ENV} must be standard Base64-encoded`,
			);
		}

		if (!pemString.includes("BEGIN PRIVATE KEY")) {
			throw new Error(
				`${PRIVATE_KEY_ENV} must be a PKCS#8 PEM private key`,
			);
		}

		let key: crypto.KeyObject;
		try {
			key = crypto.createPrivateKey(pemString);
		} catch {
			throw new Error(
				`${PRIVATE_KEY_ENV} could not be parsed as a private key`,
			);
		}

		if (key.type !== "private") {
			throw new Error(
				`${PRIVATE_KEY_ENV} must be a private key, got public key`,
			);
		}
		if (key.asymmetricKeyType !== "ed25519") {
			throw new Error(
				`${PRIVATE_KEY_ENV} must be an Ed25519 key, got ${key.asymmetricKeyType}`,
			);
		}

		this.privateKey = key;
	}

	/**
	 * Signs a user identity assertion for the given subject.
	 *
	 * @param sub - The authenticated internal user ID (UUID string).
	 * @returns A compact JWS assertion string.
	 */
	sign(sub: string): string {
		const now = Math.floor(Date.now() / 1000);
		const header = { alg: "EdDSA", typ: "JWT" };
		const payload = {
			sub,
			iss: ISSUER,
			aud: AUDIENCE,
			iat: now,
			exp: now + MAX_LIFETIME_SECONDS,
			jti: crypto.randomUUID(),
		};

		const headerB64 = urlsafeB64Encode(
			Buffer.from(JSON.stringify(header), "utf8"),
		);
		const payloadB64 = urlsafeB64Encode(
			Buffer.from(JSON.stringify(payload), "utf8"),
		);
		const signingInput = `${headerB64}.${payloadB64}`;
		const signature = crypto.sign(
			null,
			Buffer.from(signingInput, "utf8"),
			this.privateKey,
		);
		const signatureB64 = urlsafeB64Encode(signature);

		return `${signingInput}.${signatureB64}`;
	}
}

/**
 * Base64URL-encodes a buffer without padding.
 */
function urlsafeB64Encode(buffer: Buffer): string {
	return buffer.toString("base64url");
}

/**
 * Creates a new EmailSigner instance, reading the private key from
 * UI_EMAIL_SIGNING_PRIVATE_KEY.
 *
 * Throws if the key is missing, malformed, or not an Ed25519 private key.
 */
export function createEmailSigner(): EmailSigner {
	return new EmailSigner();
}
