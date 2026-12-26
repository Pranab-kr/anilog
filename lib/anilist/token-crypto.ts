import "server-only";

import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

const ENCRYPTED_PREFIX = "enc:v1:";
const IV_BYTES = 12;

function getEncryptionKey(): Buffer | null {
  const secret =
    process.env.ANILIST_TOKEN_ENCRYPTION_KEY || process.env.BETTER_AUTH_SECRET;
  if (!secret) return null;
  return createHash("sha256").update(secret).digest();
}

/**
 * Encrypts an AniList access token with AES-256-GCM before storing it in Postgres.
 * Falls back to plaintext only if no encryption secret is configured.
 */
export function encryptAniListToken(token: string): string {
  if (!token || token.startsWith(ENCRYPTED_PREFIX)) return token;
  const key = getEncryptionKey();
  if (!key) return token;

  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();

  return `${ENCRYPTED_PREFIX}${iv.toString("base64url")}:${tag.toString("base64url")}:${encrypted.toString("base64url")}`;
}

/**
 * Decrypts a stored AniList access token.
 * Legacy plaintext tokens (without the `enc:v1:` prefix) are returned as-is for backwards compatibility.
 */
export function decryptAniListToken(stored: string): string {
  if (!stored.startsWith(ENCRYPTED_PREFIX)) {
    return stored;
  }

  const key = getEncryptionKey();
  if (!key) {
    throw new Error(
      "Missing ANILIST_TOKEN_ENCRYPTION_KEY or BETTER_AUTH_SECRET to decrypt AniList token",
    );
  }

  const payload = stored.slice(ENCRYPTED_PREFIX.length);
  const parts = payload.split(":");
  if (parts.length !== 3) {
    throw new Error("Malformed encrypted AniList token");
  }

  const [ivB64, tagB64, dataB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const tag = Buffer.from(tagB64, "base64url");
  const data = Buffer.from(dataB64, "base64url");

  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}
