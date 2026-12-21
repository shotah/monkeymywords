/** Default cap for app JSON APIs: requests per window per IP per path. */
export const API_RATE_LIMIT_DEFAULT = {
  max: 60,
  windowSec: 60,
} as const;

/** Stricter cap for Better Auth email sign-in (in addition to Better Auth's limiter). */
export const API_RATE_LIMIT_AUTH_SIGN_IN = {
  max: 10,
  windowSec: 60,
} as const;

export type RateLimitConfig = {
  max: number;
  windowSec: number;
};

export type RateLimitBucket = {
  count: number;
  windowStartSec: number;
};

export type RateLimitDecision = {
  allowed: boolean;
  bucket: RateLimitBucket;
  retryAfterSec?: number;
};

const CLIENT_IP_HEADER = "cf-connecting-ip";
const AUTH_SIGN_IN_SUFFIX = "/sign-in/email";

export function getClientIpFromRequest(request: Request): string {
  const ip = request.headers.get(CLIENT_IP_HEADER)?.trim();
  return ip && ip.length > 0 ? ip : "unknown";
}

export function rateLimitKeyForRequest(request: Request): string {
  const pathname = new URL(request.url).pathname;
  const ip = getClientIpFromRequest(request);
  return `app:${ip}:${pathname}`;
}

export function rateLimitConfigForRequest(request: Request): RateLimitConfig {
  const pathname = new URL(request.url).pathname;
  if (pathname === `/api/auth${AUTH_SIGN_IN_SUFFIX}` || pathname.endsWith(AUTH_SIGN_IN_SUFFIX)) {
    return API_RATE_LIMIT_AUTH_SIGN_IN;
  }
  return API_RATE_LIMIT_DEFAULT;
}

/** Pure windowed counter step (no I/O). */
export function rateLimitAfterRequest(
  existing: RateLimitBucket | null,
  nowSec: number,
  config: RateLimitConfig,
): RateLimitDecision {
  const { max, windowSec } = config;
  const windowElapsed = existing === null || nowSec - existing.windowStartSec >= windowSec;

  if (windowElapsed) {
    return {
      allowed: true,
      bucket: { count: 1, windowStartSec: nowSec },
    };
  }

  const nextCount = existing.count + 1;
  if (nextCount > max) {
    const retryAfterSec = Math.max(1, windowSec - (nowSec - existing.windowStartSec));
    return {
      allowed: false,
      bucket: existing,
      retryAfterSec,
    };
  }

  return {
    allowed: true,
    bucket: {
      count: nextCount,
      windowStartSec: existing.windowStartSec,
    },
  };
}

export function tooManyRequestsResponse(retryAfterSec?: number): Response {
  const headers: HeadersInit = {};
  if (retryAfterSec !== undefined) {
    headers["Retry-After"] = String(retryAfterSec);
  }
  return Response.json({ error: "Too many requests" }, { status: 429, headers });
}
