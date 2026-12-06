import assert from "node:assert/strict";
import test from "node:test";
import * as crypto from "node:crypto";
import { EmailSigner, createEmailSigner } from "./email-signer";

// Generate a test Ed25519 key pair for signing tests.
function generateTestKeyPair(): { privateKeyPem: string } {
	const { privateKey } = crypto.generateKeyPairSync("ed25519", {
		privateKeyEncoding: {
			type: "pkcs8",
			format: "pem",
		},
	});
	return {
		privateKeyPem: privateKey as string,
	};
}

function base64UrlDecode(input: string): Buffer {
	return Buffer.from(input, "base64url");
}

function decodeJwtPayload(jws: string): Record<string, unknown> {
	const parts = jws.split(".");
	assert.strictEqual(parts.length, 3, "JWS must have three segments");
	const payloadB64 = parts[1];
	const payloadBytes = base64UrlDecode(payloadB64);
	return JSON.parse(Buffer.from(payloadBytes).toString("utf8"));
}

test("email-signer: signs a valid assertion", () => {
	const { privateKeyPem } = generateTestKeyPair();
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = Buffer.from(
		privateKeyPem,
		"utf8",
	).toString("base64");

	try {
		const signer = createEmailSigner();
		const jws = signer.sign("test-user-12345678-1234-1234-1234-123456789012");

		assert.ok(jws, "JWS should not be empty");
		const parts = jws.split(".");
		assert.strictEqual(parts.length, 3, "JWS must have three segments");

		const payload = decodeJwtPayload(jws);
		assert.strictEqual(
			payload.sub,
			"test-user-12345678-1234-1234-1234-123456789012",
		);
		assert.strictEqual(payload.iss, "jiffycrm-ui");
		assert.strictEqual(payload.aud, "jiffycrm-email");
		assert.ok(typeof payload.iat === "number", "iat must be a number");
		assert.ok(typeof payload.exp === "number", "exp must be a number");
		assert.ok(typeof payload.jti === "string", "jti must be a string");
		assert.ok(payload.exp > payload.iat, "exp must be after iat");
		assert.ok(
			payload.exp - payload.iat <= 300,
			"lifetime must not exceed 300 seconds",
		);
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});

test("email-signer: rejects missing private key env var", () => {
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;

	try {
		assert.throws(() => createEmailSigner(), /UI_EMAIL_SIGNING_PRIVATE_KEY/);
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});

test("email-signer: rejects invalid base64", () => {
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = "not-valid-base64!!!";

	try {
		assert.throws(() => createEmailSigner());
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});

test("email-signer: rejects malformed PEM", () => {
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = Buffer.from(
		"not a valid pem key",
		"utf8",
	).toString("base64");

	try {
		assert.throws(() => createEmailSigner());
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});

test("email-signer: rejects non-Ed25519 key", () => {
	const { privateKey: rsaKey } = crypto.generateKeyPairSync("rsa", {
		modulusLength: 2048,
		privateKeyEncoding: { type: "pkcs8", format: "pem" },
	});
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = Buffer.from(
		rsaKey as string,
		"utf8",
	).toString("base64");

	try {
		assert.throws(() => createEmailSigner(), /Ed25519/);
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});

test("email-signer: produces unique jti per call", () => {
	const { privateKeyPem } = generateTestKeyPair();
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = Buffer.from(
		privateKeyPem,
		"utf8",
	).toString("base64");

	try {
		const signer = createEmailSigner();
		const jws1 = signer.sign("test-user-1");
		const jws2 = signer.sign("test-user-1");
		const payload1 = decodeJwtPayload(jws1);
		const payload2 = decodeJwtPayload(jws2);
		assert.notStrictEqual(
			payload1.jti,
			payload2.jti,
			"jti must be unique per call",
		);
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});

test("email-signer: never includes kid header", () => {
	const { privateKeyPem } = generateTestKeyPair();
	const originalEnv = process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
	process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = Buffer.from(
		privateKeyPem,
		"utf8",
	).toString("base64");

	try {
		const signer = createEmailSigner();
		const jws = signer.sign("test-user-1");
		const parts = jws.split(".");
		const headerB64 = parts[0];
		const headerBytes = base64UrlDecode(headerB64);
		const header = JSON.parse(Buffer.from(headerBytes).toString("utf8"));
		assert.strictEqual(header.kid, undefined, "kid must not be included");
		assert.strictEqual(header.alg, "EdDSA", "alg must be EdDSA");
		assert.strictEqual(header.typ, "JWT", "typ must be JWT");
	} finally {
		if (originalEnv === undefined) {
			delete process.env.UI_EMAIL_SIGNING_PRIVATE_KEY;
		} else {
			process.env.UI_EMAIL_SIGNING_PRIVATE_KEY = originalEnv;
		}
	}
});
