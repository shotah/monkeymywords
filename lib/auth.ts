import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import { env } from "cloudflare:workers";
import { ac, adminRole, studentRole, teacherRole } from "@/lib/permissions";
export type { AppRole } from "@/lib/roles";

function requireEnv(name: keyof typeof env): string {
  const value = env[name];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing or empty binding: ${name}`);
  }
  return value;
}

export const auth = betterAuth({
  database: env.DB,
  secret: requireEnv("BETTER_AUTH_SECRET"),
  baseURL: requireEnv("BETTER_AUTH_URL"),
  advanced: {
    ipAddress: {
      ipAddressHeaders: ["cf-connecting-ip"],
    },
  },
  rateLimit: {
    enabled: true,
    storage: "database",
  },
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
