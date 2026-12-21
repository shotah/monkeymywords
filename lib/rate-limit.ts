import { env } from "cloudflare:workers";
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
  const db = env.DB;
  return {
    async get(key) {
      return db
        .prepare(`SELECT count, window_start FROM app_rate_limit WHERE key = ?`)
        .bind(key)
        .first<{ count: number; window_start: number }>();
    },
    async set(key, bucket) {
      await db
        .prepare(
          `INSERT INTO app_rate_limit (key, count, window_start)
           VALUES (?, ?, ?)
           ON CONFLICT(key) DO UPDATE SET
             count = excluded.count,
             window_start = excluded.window_start`,
        )
        .bind(key, bucket.count, bucket.windowStartSec)
        .run();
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
