/**
 * Production-only: seed the first admin into remote D1 via the Cloudflare REST API.
 * Passwords are hashed through Better Auth (same as local seed), never logged.
 */
import { createSeedAuth, ensureAdminUser } from "./lib/seed-auth";
import { requireAuthSeedFromRecord, requireRemoteD1Env } from "./lib/seed-config";
import { createRemoteD1 } from "./lib/remote-d1";

async function main() {
  const authSeed = requireAuthSeedFromRecord(process.env);
  const d1Env = requireRemoteD1Env(process.env);

  const db = createRemoteD1({
    accountId: d1Env.accountId,
    databaseId: d1Env.databaseId,
    apiToken: d1Env.apiToken,
  });

  const auth = createSeedAuth(db, authSeed.secret, authSeed.baseURL);

  const seedDb = {
    findExistingByEmail: async (email: string) => {
      const row = await db
        .prepare('SELECT id, role, banned, banExpires FROM "user" WHERE email = ?')
        .bind(email)
        .first<{ id: string }>();
      return row ?? undefined;
    },
    execute: async (sql: string, params: unknown[]) => {
      await db
        .prepare(sql)
        .bind(...params)
        .run();
    },
    queryFirst: async <T,>(sql: string, params: unknown[]) => {
      return (
        (await db
          .prepare(sql)
          .bind(...params)
          .first<T>()) ?? undefined
      );
    },
  };

  await ensureAdminUser(auth, seedDb, authSeed.seedAdmin);

  console.log("Remote admin seed complete.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
