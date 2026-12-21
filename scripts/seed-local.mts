/**
 * Local-only seed using Better Auth APIs against the local D1 SQLite file.
 */
import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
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

  async function ensureUser(spec: (typeof DEMO)[keyof typeof DEMO]) {
    const existing = db.prepare("SELECT id FROM user WHERE email = ?").get(spec.email) as
      | { id: string }
      | undefined;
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

  const seedDb = {
    findExistingByEmail: async (email: string) => {
      const row = db
        .prepare("SELECT id, role, banned, banExpires FROM user WHERE email = ?")
        .get(email) as
        | {
            id: string;
            role: string | null;
            banned: number | null;
            banExpires: string | null;
          }
        | undefined;
      return row;
    },
    execute: async (sql: string, params: unknown[]) => {
      db.prepare(sql).run(...params);
    },
    queryFirst: async <T,>(sql: string, params: unknown[]) => {
      return db.prepare(sql).get(...params) as T | undefined;
    },
  };

  await ensureAdminUser(auth, seedDb, seedAdmin);

  const teacherId = await ensureUser(DEMO.teacher);
  const studentId = await ensureUser(DEMO.student);

  db.exec(`
    DELETE FROM student_categories;
    DELETE FROM group_students;
    DELETE FROM group_teachers;
    DELETE FROM group_keywords;
    DELETE FROM groups;
    DELETE FROM categories;
  `);

  const groupId = crypto.randomUUID();
  const categoryId = crypto.randomUUID();
  db.prepare("INSERT INTO groups (id, name) VALUES (?, ?)").run(groupId, "Group A");
  db.prepare("INSERT INTO group_keywords (group_id, keyword) VALUES (?, ?)").run(
    groupId,
    "group a",
  );
  db.prepare("INSERT INTO group_keywords (group_id, keyword) VALUES (?, ?)").run(
    groupId,
    "grade 5",
  );
  db.prepare("INSERT INTO group_teachers (group_id, teacher_user_id) VALUES (?, ?)").run(
    groupId,
    teacherId,
  );
  db.prepare("INSERT INTO group_students (group_id, student_user_id) VALUES (?, ?)").run(
    groupId,
    studentId,
  );
  db.prepare("INSERT INTO categories (id, name) VALUES (?, ?)").run(categoryId, "Animals");
  db.prepare(
    `INSERT INTO student_categories (student_user_id, category_id, assigned_by_user_id)
       VALUES (?, ?, ?)`,
  ).run(studentId, categoryId, teacherId);

  db.pragma("wal_checkpoint(FULL)");
  db.close();
  console.log("Local seed complete.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
