import { describe, expect, it } from "vitest";
import { requireAuthSeedFromRecord, requireRemoteD1Env } from "../scripts/lib/seed-config";

describe("requireAuthSeedFromRecord", () => {
  it("throws when required secrets are missing", () => {
    expect(() => requireAuthSeedFromRecord({})).toThrow(
      /Missing required environment variable\(s\)/,
    );
    expect(() =>
      requireAuthSeedFromRecord({
        BETTER_AUTH_SECRET: "s",
        BETTER_AUTH_URL: "http://localhost",
      }),
    ).toThrow(/SEED_ADMIN_EMAIL/);
  });

  it("rejects short passwords", () => {
    expect(() =>
      requireAuthSeedFromRecord({
        BETTER_AUTH_SECRET: "secret-long-enough-for-auth",
        BETTER_AUTH_URL: "https://example.com",
        SEED_ADMIN_EMAIL: "a@b.c",
        SEED_ADMIN_PASSWORD: "short",
        SEED_ADMIN_NAME: "Admin",
      }),
    ).toThrow(/at least 8 characters/);
  });

  it("returns config when all values are present", () => {
    const cfg = requireAuthSeedFromRecord({
      BETTER_AUTH_SECRET: "secret-long-enough-for-auth",
      BETTER_AUTH_URL: "https://example.com",
      SEED_ADMIN_EMAIL: "admin@example.com",
      SEED_ADMIN_PASSWORD: "password123",
      SEED_ADMIN_NAME: "Admin",
    });
    expect(cfg.seedAdmin.email).toBe("admin@example.com");
    expect(cfg.baseURL).toBe("https://example.com");
  });
});

describe("requireRemoteD1Env", () => {
  it("throws when Cloudflare credentials are missing", () => {
    expect(() => requireRemoteD1Env({})).toThrow(/CLOUDFLARE_API_TOKEN/);
  });
});
