import { describe, expect, it } from "vitest";
import {
  API_RATE_LIMIT_AUTH_SIGN_IN,
  API_RATE_LIMIT_DEFAULT,
  rateLimitAfterRequest,
  rateLimitConfigForRequest,
  rateLimitKeyForRequest,
  type RateLimitBucket,
} from "@/lib/rate-limit-policy";

describe("rateLimitAfterRequest", () => {
  const config = { max: 3, windowSec: 60 };
  const windowStart = 1_000;

  it("starts a new window when there is no prior bucket", () => {
    const decision = rateLimitAfterRequest(null, windowStart, config);
    expect(decision.allowed).toBe(true);
    expect(decision.bucket).toEqual({ count: 1, windowStartSec: windowStart });
  });

  it("starts a new window when the previous window expired", () => {
    const existing: RateLimitBucket = { count: 3, windowStartSec: windowStart };
    const decision = rateLimitAfterRequest(existing, windowStart + config.windowSec, config);
    expect(decision.allowed).toBe(true);
    expect(decision.bucket.count).toBe(1);
    expect(decision.bucket.windowStartSec).toBe(windowStart + config.windowSec);
  });

  it("allows requests until the max is reached", () => {
    let bucket: RateLimitBucket = { count: 1, windowStartSec: windowStart };
    for (let i = 2; i <= config.max; i++) {
      const decision = rateLimitAfterRequest(bucket, windowStart + 5, config);
      expect(decision.allowed).toBe(true);
      expect(decision.bucket.count).toBe(i);
      bucket = decision.bucket;
    }
  });

  it("rejects when over the max and returns retry-after", () => {
    const existing: RateLimitBucket = { count: 3, windowStartSec: windowStart };
    const now = windowStart + 20;
    const decision = rateLimitAfterRequest(existing, now, config);
    expect(decision.allowed).toBe(false);
    expect(decision.retryAfterSec).toBe(40);
    expect(decision.bucket).toEqual(existing);
  });
});

describe("rateLimitConfigForRequest", () => {
  it("uses stricter limits for email sign-in", () => {
    const request = new Request("https://example.com/api/auth/sign-in/email", {
      method: "POST",
    });
    expect(rateLimitConfigForRequest(request)).toEqual(API_RATE_LIMIT_AUTH_SIGN_IN);
  });

  it("uses default limits for other API paths", () => {
    const request = new Request("https://example.com/api/health");
    expect(rateLimitConfigForRequest(request)).toEqual(API_RATE_LIMIT_DEFAULT);
  });
});

describe("rateLimitKeyForRequest", () => {
  it("keys by cf-connecting-ip and pathname", () => {
    const request = new Request("https://example.com/api/locale", {
      headers: { "cf-connecting-ip": "203.0.113.10" },
    });
    expect(rateLimitKeyForRequest(request)).toBe("app:203.0.113.10:/api/locale");
  });

  it("falls back to unknown when the IP header is missing", () => {
    const request = new Request("https://example.com/api/theme");
    expect(rateLimitKeyForRequest(request)).toBe("app:unknown:/api/theme");
  });
});
