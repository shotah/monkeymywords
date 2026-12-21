import { hashPassword } from "better-auth/crypto";
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { and, eq } from "drizzle-orm";
import type { BaseSQLiteDatabase } from "drizzle-orm/sqlite-core";
import { ac, adminRole, studentRole, teacherRole } from "../../lib/permissions";
import { shouldRecoverSeededAdmin } from "../../lib/auth-policy";
import type * as schema from "../../lib/db/schema";
import { account, superAdmin, user } from "../../lib/db/schema";
import type { SeedAdmin } from "./seed-config";

export const SUPER_ADMIN_ROW_ID = 1;

export type SeedDrizzleDb = BaseSQLiteDatabase<"sync" | "async", unknown, typeof schema>;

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

export async function upsertSuperAdminUserId(db: SeedDrizzleDb, userId: string): Promise<void> {
  await Promise.resolve(
    db
      .insert(superAdmin)
      .values({ id: SUPER_ADMIN_ROW_ID, user_id: userId })
      .onConflictDoUpdate({
        target: superAdmin.id,
        set: { user_id: userId },
      })
      .run(),
  );
}

export async function restoreSeededAdminUser(
  db: SeedDrizzleDb,
  userId: string,
  seedAdmin: SeedAdmin,
): Promise<void> {
  const hashedPassword = await hashPassword(seedAdmin.password);
  const now = new Date().toISOString();

  await Promise.resolve(
    db
      .update(user)
      .set({
        name: seedAdmin.name,
        role: "admin",
        banned: null,
        banReason: null,
        banExpires: null,
        updatedAt: now,
      })
      .where(eq(user.id, userId))
      .run(),
  );

  const existingAccount = await Promise.resolve(
    db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .get(),
  );

  if (existingAccount) {
    await Promise.resolve(
      db
        .update(account)
        .set({
          password: hashedPassword,
          updatedAt: now,
        })
        .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
        .run(),
    );
    return;
  }

  const accountId = crypto.randomUUID();
  await Promise.resolve(
    db
      .insert(account)
      .values({
        id: accountId,
        accountId: userId,
        providerId: "credential",
        userId,
        password: hashedPassword,
        createdAt: now,
        updatedAt: now,
      })
      .run(),
  );
}

async function userHasCredentialAccount(db: SeedDrizzleDb, userId: string): Promise<boolean> {
  const row = await Promise.resolve(
    db
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, userId), eq(account.providerId, "credential")))
      .get(),
  );
  return row !== null && row !== undefined;
}

export async function ensureAdminUser(
  auth: ReturnType<typeof createSeedAuth>,
  db: SeedDrizzleDb,
  seedAdmin: SeedAdmin,
): Promise<string> {
  const existing = await Promise.resolve(
    db
      .select({
        id: user.id,
        role: user.role,
        banned: user.banned,
        banExpires: user.banExpires,
      })
      .from(user)
      .where(eq(user.email, seedAdmin.email))
      .get(),
  );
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
