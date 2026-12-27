import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  decryptAniListToken,
  encryptAniListToken,
} from "@/lib/anilist/token-crypto";

describe("AniList token encryption", () => {
  const originalKey = process.env.ANILIST_TOKEN_ENCRYPTION_KEY;
  const originalAuthSecret = process.env.BETTER_AUTH_SECRET;

  beforeEach(() => {
    process.env.ANILIST_TOKEN_ENCRYPTION_KEY = "unit-test-encryption-secret";
    delete process.env.BETTER_AUTH_SECRET;
  });

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.ANILIST_TOKEN_ENCRYPTION_KEY;
    } else {
      process.env.ANILIST_TOKEN_ENCRYPTION_KEY = originalKey;
    }
    if (originalAuthSecret === undefined) {
      delete process.env.BETTER_AUTH_SECRET;
    } else {
      process.env.BETTER_AUTH_SECRET = originalAuthSecret;
    }
  });

  it("round-trips encrypted tokens with unique random IVs", () => {
    const raw = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.test-token";
    const enc1 = encryptAniListToken(raw);
    const enc2 = encryptAniListToken(raw);

    expect(enc1).toMatch(/^enc:v1:/);
    expect(enc1).not.toBe(enc2);
    expect(decryptAniListToken(enc1)).toBe(raw);
    expect(decryptAniListToken(enc2)).toBe(raw);
  });

  it("returns legacy plaintext tokens transparently", () => {
    const legacy = "legacy-plaintext-jwt";
    expect(decryptAniListToken(legacy)).toBe(legacy);
  });

  it("rejects tampered ciphertext", () => {
    const enc = encryptAniListToken("secret-token");
    const index = enc.lastIndexOf(":") + 1;
    const tampered = enc.slice(0, index) + (enc[index] === "A" ? "B" : "A") + enc.slice(index + 1);
    expect(() => decryptAniListToken(tampered)).toThrow();
  });
});
