export type SeedAdmin = {
  email: string;
  password: string;
  name: string;
};

export type AuthSeedConfig = {
  secret: string;
  baseURL: string;
  seedAdmin: SeedAdmin;
};

const REQUIRED_ENV_KEYS = [
  "BETTER_AUTH_SECRET",
  "BETTER_AUTH_URL",
  "SEED_ADMIN_EMAIL",
  "SEED_ADMIN_PASSWORD",
  "SEED_ADMIN_NAME",
] as const;

export function readDevVar(text: string, name: string): string | undefined {
  const value = text.match(new RegExp(`^${name}=(.+)$`, "m"))?.[1]?.trim();
  return value || undefined;
}

export function parseDevVarsFile(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq <= 0) continue;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim();
    if (key) out[key] = value;
  }
  return out;
}

function missingKeys(vars: Record<string, string | undefined>, keys: readonly string[]): string[] {
  return keys.filter((key) => {
    const value = vars[key]?.trim();
    return !value;
  });
}

/** Validate auth + first-admin seed values from env-like records (process.env or `.dev.vars`). */
export function requireAuthSeedFromRecord(
  vars: Record<string, string | undefined>,
  sourceLabel = "environment",
): AuthSeedConfig {
  const missing = missingKeys(vars, REQUIRED_ENV_KEYS);
  if (missing.length > 0) {
    throw new Error(`Missing required ${sourceLabel} variable(s): ${missing.join(", ")}`);
  }

  const secret = vars.BETTER_AUTH_SECRET!.trim();
  const baseURL = vars.BETTER_AUTH_URL!.trim();
  const email = vars.SEED_ADMIN_EMAIL!.trim();
  const password = vars.SEED_ADMIN_PASSWORD!;
  const name = vars.SEED_ADMIN_NAME!.trim();

  if (password.length < 8) {
    throw new Error(`SEED_ADMIN_PASSWORD must be at least 8 characters in ${sourceLabel}`);
  }

  return {
    secret,
    baseURL,
    seedAdmin: { email, password, name },
  };
}

export function requireRemoteD1Env(vars: Record<string, string | undefined>): {
  accountId: string;
  databaseId: string;
  apiToken: string;
} {
  const missing = missingKeys(vars, [
    "CLOUDFLARE_API_TOKEN",
    "CLOUDFLARE_ACCOUNT_ID",
    "CLOUDFLARE_D1_DATABASE_ID",
  ]);
  if (missing.length > 0) {
    throw new Error(`Missing required Cloudflare ${missing.join(", ")} for remote D1`);
  }

  return {
    apiToken: vars.CLOUDFLARE_API_TOKEN!.trim(),
    accountId: vars.CLOUDFLARE_ACCOUNT_ID!.trim(),
    databaseId: vars.CLOUDFLARE_D1_DATABASE_ID!.trim(),
  };
}
