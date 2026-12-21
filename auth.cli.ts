/**
 * Minimal auth config for `npx auth generate` only (Node CLI cannot import cloudflare:workers).
 */
import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import Database from "better-sqlite3";
import { ac, adminRole, studentRole, teacherRole } from "./lib/permissions";

export const auth = betterAuth({
  database: new Database(":memory:"),
  secret: "cli-only-secret-at-least-32-characters-long",
  baseURL: "http://localhost:5173",
  emailAndPassword: {
    enabled: true,
    disableSignUp: true,
  },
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
