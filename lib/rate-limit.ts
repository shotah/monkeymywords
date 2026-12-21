import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { appRateLimit } from "@/lib/db/schema";
import {
  rateLimitAfterRequest,
  rateLimitConfigForRequest,
  rateLimitKeyForRequest,
  tooManyRequestsResponse,
  type RateLimitBucket,
  type RateLimitConfig,
} from "@/lib/rate-limit-policy";

export {
  API_RATE_LIMIT_AUTH_SIGN_IN,
  API_RATE_LIMIT_DEFAULT,
  getClientIpFromRequest,
  rateLimitAfterRequest,
  rateLimitConfigForRequest,
  rateLimitKeyForRequest,
  tooManyRequestsResponse,
  type RateLimitBucket,
  type RateLimitConfig,
  type RateLimitDecision,
} from "@/lib/rate-limit-policy";

type RateLimitStore = {
  get(key: string): Promise<{ count: number; window_start: number } | null>;
  set(key: string, bucket: RateLimitBucket): Promise<void>;
};

async function defaultRateLimitStore(): Promise<RateLimitStore> {
  const db = getDb();
  return {
    async get(key) {
      const row = await db
        .select({ count: appRateLimit.count, window_start: appRateLimit.window_start })
        .from(appRateLimit)
        .where(eq(appRateLimit.key, key))
        .get();
      return row ?? null;
    },
    async set(key, bucket) {
      await db
        .insert(appRateLimit)
        .values({ key, count: bucket.count, window_start: bucket.windowStartSec })
        .onConflictDoUpdate({
          target: appRateLimit.key,
          set: {
            count: bucket.count,
            window_start: bucket.windowStartSec,
          },
        });
    },
  };
}

export type EnforceRateLimitOptions = {
  config?: RateLimitConfig | ((request: Request) => RateLimitConfig);
  nowSec?: number;
  store?: RateLimitStore;
};

export async function enforceApiRateLimit(
  request: Request,
  options?: EnforceRateLimitOptions,
): Promise<Response | null> {
  const config =
    typeof options?.config === "function"
      ? options.config(request)
      : (options?.config ?? rateLimitConfigForRequest(request));
  const nowSec = options?.nowSec ?? Math.floor(Date.now() / 1000);
  const store = options?.store ?? (await defaultRateLimitStore());
  const key = rateLimitKeyForRequest(request);

  const row = await store.get(key);
  const existing = row ? { count: row.count, windowStartSec: row.window_start } : null;
  const decision = rateLimitAfterRequest(existing, nowSec, config);

  if (decision.allowed) {
    await store.set(key, decision.bucket);
    return null;
  }

  return tooManyRequestsResponse(decision.retryAfterSec);
}

type ApiRateLimitOptions = EnforceRateLimitOptions;

export function withApiRateLimit(
  handler: (request: Request) => Promise<Response> | Response,
  options?: ApiRateLimitOptions,
): (request: Request) => Promise<Response>;

export function withApiRateLimit<TContext>(
  handler: (request: Request, context: TContext) => Promise<Response> | Response,
  options?: ApiRateLimitOptions,
): (request: Request, context: TContext) => Promise<Response>;

export function withApiRateLimit(
  handler: (request: Request, context?: unknown) => Promise<Response> | Response,
  options?: ApiRateLimitOptions,
): (request: Request, context?: unknown) => Promise<Response> {
  return async (request: Request, context?: unknown) => {
    const limited = await enforceApiRateLimit(request, options);
    if (limited) {
      return limited;
    }
    if (context !== undefined) {
      return handler(request, context);
    }
    return handler(request);
  };
}
