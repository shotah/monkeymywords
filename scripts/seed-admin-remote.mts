/**
 * Production-only: seed the first admin into remote D1 via the Cloudflare REST API.
 * Passwords are hashed through Better Auth (same as local seed), never logged.
 */
import { drizzle } from "drizzle-orm/d1";
import * as schema from "../lib/db/schema";
import { createSeedAuth, ensureAdminUser } from "./lib/seed-auth";
import { requireAuthSeedFromRecord, requireRemoteD1Env } from "./lib/seed-config";
import { createRemoteD1 } from "./lib/remote-d1";

async function main() {
  const authSeed = requireAuthSeedFromRecord(process.env);
  const d1Env = requireRemoteD1Env(process.env);

  const remote = createRemoteD1({
    accountId: d1Env.accountId,
    databaseId: d1Env.databaseId,
    apiToken: d1Env.apiToken,
  });

  const auth = createSeedAuth(remote, authSeed.secret, authSeed.baseURL);
  const drizzleDb = drizzle(remote, { schema });

  await ensureAdminUser(auth, drizzleDb, authSeed.seedAdmin);

  console.log("Remote admin seed complete.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
