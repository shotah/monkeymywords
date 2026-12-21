/**
 * Local-only seed using Better Auth APIs against the local D1 SQLite file.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { and, eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import * as schema from "../lib/db/schema";
import {
  categories,
  groupKeywords,
  groups,
  groupStudents,
  groupTeachers,
  studentCategories,
  user,
} from "../lib/db/schema";
import { createSeedAuth, ensureAdminUser } from "./lib/seed-auth";
import { parseDevVarsFile, requireAuthSeedFromRecord } from "./lib/seed-config";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const d1Dir = path.join(root, ".cloudflare", "state", "v3", "d1", "miniflare-D1DatabaseObject");

const DEMO = {
  teacher: {
    email: "fiona.g@example.net",
    password: "MonkeyTeacher123!",
    name: "Fiona Teacher",
    role: "teacher" as const,
  },
  student: {
    email: "nina.v@example.com",
    password: "MonkeyStudent123!",
    name: "Nina Student",
    role: "student" as const,
  },
};

function resolveSqlitePath(): string {
  const marker = path.join(root, ".cloudflare", "d1-sqlite-basename");
  if (fs.existsSync(marker)) {
    const base = fs.readFileSync(marker, "utf8").trim();
    const full = path.join(d1Dir, base);
    if (base && fs.existsSync(full)) return full;
  }
  throw new Error("Missing .cloudflare/d1-sqlite-basename; run npm run db:migrate:local first.");
}

function loadDevVars(): ReturnType<typeof requireAuthSeedFromRecord> {
  const devVarsPath = path.join(root, ".dev.vars");
  if (!fs.existsSync(devVarsPath)) {
    throw new Error(
      "Missing .dev.vars; copy .dev.vars.example to .dev.vars and set required keys.",
    );
  }
  const text = fs.readFileSync(devVarsPath, "utf8");
  return requireAuthSeedFromRecord(parseDevVarsFile(text), ".dev.vars");
}

async function main() {
  execSync("node scripts/ensure-local-d1-id.mjs", { cwd: root, stdio: "pipe" });
  const sqlitePath = resolveSqlitePath();
  const { secret, baseURL, seedAdmin } = loadDevVars();

  const auth = createSeedAuth(new Database(sqlitePath), secret, baseURL);

  const db = new Database(sqlitePath);
  const drizzleDb = drizzle(db, { schema });

  async function ensureUser(spec: (typeof DEMO)[keyof typeof DEMO]) {
    const existing = drizzleDb
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, spec.email))
      .get();
    if (existing) return existing.id;

    const created = await auth.api.createUser({
      body: {
        email: spec.email,
        password: spec.password,
        name: spec.name,
        role: spec.role,
      },
    });
    return created.user.id;
  }

  await ensureAdminUser(auth, drizzleDb, seedAdmin);

  const teacherId = await ensureUser(DEMO.teacher);
  const studentId = await ensureUser(DEMO.student);

  const groupName = "Group A";
  const existingGroup = drizzleDb
    .select({ id: groups.id })
    .from(groups)
    .where(eq(groups.name, groupName))
    .orderBy(groups.created_at)
    .limit(1)
    .get();
  const groupId = existingGroup?.id ?? crypto.randomUUID();
  if (!existingGroup) {
    drizzleDb.insert(groups).values({ id: groupId, name: groupName }).run();
  }

  for (const keyword of ["group a", "grade 5"] as const) {
    drizzleDb
      .insert(groupKeywords)
      .values({ group_id: groupId, keyword })
      .onConflictDoNothing()
      .run();
  }
  drizzleDb
    .insert(groupTeachers)
    .values({ group_id: groupId, teacher_user_id: teacherId })
    .onConflictDoNothing()
    .run();
  drizzleDb
    .insert(groupStudents)
    .values({ group_id: groupId, student_user_id: studentId })
    .onConflictDoNothing()
    .run();

  const categoryName = "Animals";
  const existingCategory = drizzleDb
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, categoryName))
    .get();
  const categoryId = existingCategory?.id ?? crypto.randomUUID();
  if (!existingCategory) {
    drizzleDb.insert(categories).values({ id: categoryId, name: categoryName }).run();
  }

  const studentCategory = drizzleDb
    .select({ student_user_id: studentCategories.student_user_id })
    .from(studentCategories)
    .where(
      and(
        eq(studentCategories.student_user_id, studentId),
        eq(studentCategories.category_id, categoryId),
      ),
    )
    .get();
  if (!studentCategory) {
    drizzleDb
      .insert(studentCategories)
      .values({
        student_user_id: studentId,
        category_id: categoryId,
        assigned_by_user_id: teacherId,
      })
      .run();
  }

  db.pragma("wal_checkpoint(FULL)");
  db.close();
  console.log("Local seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
