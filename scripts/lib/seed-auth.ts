import { hashPassword } from "better-auth/crypto";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { ac, adminRole, studentRole, teacherRole } from "../../lib/permissions";
import { shouldRecoverSeededAdmin } from "../../lib/auth-policy";
import type { SeedAdmin } from "./seed-config";

export const SUPER_ADMIN_ROW_ID = 1;

export type SeedExistingAdminByEmail = {
  id: string;
  role: string | null;
  banned: number | null;
  banExpires: string | null;
};

export type SeedAdminDatabase = {
  findExistingByEmail: (email: string) => Promise<SeedExistingAdminByEmail | null | undefined>;
  execute: (sql: string, params: unknown[]) => Promise<void>;
  queryFirst: <T>(sql: string, params: unknown[]) => Promise<T | null | undefined>;
};

export function createSeedAuth(database: unknown, secret: string, baseURL: string) {
  return betterAuth({
    database,
    secret,
    baseURL,
    emailAndPassword: { enabled: true, disableSignUp: true },
    plugins: [
      admin({
        ac,
        roles: {
          admin: adminRole,
          teacher: teacherRole,
          student: studentRole,
        },
        defaultRole: "student",
      }),
    ],
  });
}

export async function upsertSuperAdminUserId(db: SeedAdminDatabase, userId: string): Promise<void> {
  await db.execute(
    `INSERT INTO super_admin (id, user_id) VALUES (?, ?)
     ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id`,
    [SUPER_ADMIN_ROW_ID, userId],
  );
}

export async function restoreSeededAdminUser(
  db: SeedAdminDatabase,
  userId: string,
  seedAdmin: SeedAdmin,
): Promise<void> {
  const hashedPassword = await hashPassword(seedAdmin.password);
  const now = new Date().toISOString();

  await db.execute(
    `UPDATE user SET name = ?, role = ?, banned = NULL, banReason = NULL, banExpires = NULL, updatedAt = ?
     WHERE id = ?`,
    [seedAdmin.name, "admin", now, userId],
  );

  const existingAccount = await db.queryFirst<{ id: string }>(
    `SELECT id FROM account WHERE userId = ? AND providerId = ? LIMIT 1`,
    [userId, "credential"],
  );

  if (existingAccount) {
    await db.execute(
      `UPDATE account SET password = ?, updatedAt = ? WHERE userId = ? AND providerId = ?`,
      [hashedPassword, now, userId, "credential"],
    );
    return;
  }

  const accountId = crypto.randomUUID();
  await db.execute(
    `INSERT INTO account (id, accountId, providerId, userId, password, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [accountId, userId, "credential", userId, hashedPassword, now, now],
  );
}

async function userHasCredentialAccount(db: SeedAdminDatabase, userId: string): Promise<boolean> {
  const row = await db.queryFirst<{ id: string }>(
    `SELECT id FROM account WHERE userId = ? AND providerId = ? LIMIT 1`,
    [userId, "credential"],
  );
  return row !== null && row !== undefined;
}

export async function ensureAdminUser(
  auth: ReturnType<typeof createSeedAuth>,
  db: SeedAdminDatabase,
  seedAdmin: SeedAdmin,
): Promise<string> {
  const existing = await db.findExistingByEmail(seedAdmin.email);
  let userId: string;

  if (existing) {
    userId = existing.id;
    const hasCredential = await userHasCredentialAccount(db, userId);
    const needsRecovery = shouldRecoverSeededAdmin(
      {
        role: existing.role,
        banned: Boolean(existing.banned),
        banExpires: existing.banExpires,
      },
      hasCredential,
    );

    if (needsRecovery) {
      await restoreSeededAdminUser(db, userId, seedAdmin);
      console.log(`Recovered seed admin (${seedAdmin.email}).`);
    } else {
      console.log(`Seed admin already active (${seedAdmin.email}); recording super admin.`);
    }
  } else {
    const created = await auth.api.createUser({
      body: {
        email: seedAdmin.email,
        password: seedAdmin.password,
        name: seedAdmin.name,
        role: "admin",
      },
    });
    userId = created.user.id;
    console.log(`Created admin (${seedAdmin.email}).`);
  }

  await upsertSuperAdminUserId(db, userId);
  return userId;
}
