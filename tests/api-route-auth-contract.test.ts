import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

const REPO_ROOT = join(import.meta.dirname, "..");
const API_ROOT = join(REPO_ROOT, "app/api");

function listRouteFiles(): string[] {
  const files: string[] = [];
  const walk = (dir: string): void => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.name === "route.ts") {
        files.push(full);
      }
    }
  };
  walk(API_ROOT);
  return files.sort();
}

function relPath(abs: string): string {
  return relative(REPO_ROOT, abs).replace(/\\/g, "/");
}

const routeFiles = listRouteFiles();

describe("API route authorization contract", () => {
  it("discovers every app/api route handler", () => {
    const paths = routeFiles.map(relPath);
    expect(paths.length).toBeGreaterThanOrEqual(29);
    const required = [
      "app/api/account/change-password/route.ts",
      "app/api/account/me/route.ts",
      "app/api/admin/users/route.ts",
      "app/api/admin/groups/[groupId]/students/route.ts",
      "app/api/auth/[...all]/route.ts",
      "app/api/health/route.ts",
      "app/api/student/me/route.ts",
      "app/api/teacher/groups/[groupId]/students/route.ts",
      "app/api/teacher/progress/route.ts",
      "app/api/teacher/groups/[groupId]/progress/route.ts",
      "app/api/progress/attempts/route.ts",
      "app/api/progress/me/route.ts",
      "app/api/progress/users/[userId]/route.ts",
      "app/api/avatars/[userId]/route.ts",
    ];
    for (const route of required) {
      expect(paths).toContain(route);
    }
  });

  it.each(routeFiles.map((file) => ({ routePath: relPath(file), file })))(
    "$routePath wraps exports with withApiRateLimit",
    ({ file }) => {
      const source = readFileSync(file, "utf8");
      const exports = [...source.matchAll(/export const (GET|POST|PUT|PATCH|DELETE)\s*=/g)].map(
        (m) => m[1],
      );
      expect(exports.length).toBeGreaterThan(0);
      for (const method of exports) {
        const pattern = new RegExp(`export const ${method}\\s*=\\s*withApiRateLimit\\s*\\(`);
        expect(source).toMatch(pattern);
      }
    },
  );

  describe("role-scoped JSON APIs", () => {
    const adminRoutes = routeFiles.filter((f) => relPath(f).startsWith("app/api/admin/"));
    const teacherRoutes = routeFiles.filter((f) => relPath(f).startsWith("app/api/teacher/"));

    it.each(adminRoutes.map((file) => ({ routePath: relPath(file), file })))(
      "$routePath requires an admin session",
      ({ file }) => {
        const source = readFileSync(file, "utf8");
        expect(source).toContain("requireSessionUser");
        expect(source).toContain('requireRole(actor, "admin")');
      },
    );

    it.each(teacherRoutes.map((file) => ({ routePath: relPath(file), file })))(
      "$routePath requires a teacher session",
      ({ file }) => {
        const source = readFileSync(file, "utf8");
        expect(source).toContain("requireSessionUser");
        expect(source).toContain('requireRole(teacher, "teacher")');
      },
    );

    it("student /api/student/me requires student role", () => {
      const source = readFileSync(join(API_ROOT, "student/me/route.ts"), "utf8");
      expect(source).toContain("requireSessionUser");
      expect(source).toContain('requireRole(student, "student")');
    });

    it.each([
      "groups/[groupId]/students/route.ts",
      "groups/[groupId]/students/[studentUserId]/route.ts",
      "groups/[groupId]/progress/route.ts",
    ] as const)("%s enforces requireTeacherGroup", (sub) => {
      const source = readFileSync(join(API_ROOT, "teacher", sub), "utf8");
      expect(source).toContain("requireTeacherGroup");
    });

    it.each(["progress/route.ts", "groups/[groupId]/progress/route.ts"] as const)(
      "teacher %s requires teacher role",
      (sub) => {
        const source = readFileSync(join(API_ROOT, "teacher", sub), "utf8");
        expect(source).toContain('requireRole(teacher, "teacher")');
      },
    );

    it("teacher category assign checks studentInTeacherGroup", () => {
      const source = readFileSync(
        join(API_ROOT, "teacher/students/[studentUserId]/categories/route.ts"),
        "utf8",
      );
      expect(source).toContain("studentInTeacherGroup");
    });
  });

  describe("account and auth session gates", () => {
    it.each(["change-password/route.ts", "me/route.ts"] as const)(
      "account %s requires a session",
      (sub) => {
        const source = readFileSync(join(API_ROOT, "account", sub), "utf8");
        expect(source).toContain("requireSessionUser");
      },
    );

    it("auth catch-all guards Better Auth admin mutations", () => {
      const source = readFileSync(join(API_ROOT, "auth/[...all]/route.ts"), "utf8");
      expect(source).toContain("getSessionUser");
      expect(source).toContain("requireSessionUser");
      expect(source).toContain('requireRole(actor, "admin")');
      expect(source).toContain("assertPasswordChangeComplete");
    });
  });

  describe("admin learner membership", () => {
    it("POST /api/admin/groups/:groupId/students requires admin session and existing user", () => {
      const source = readFileSync(
        join(API_ROOT, "admin/groups/[groupId]/students/route.ts"),
        "utf8",
      );
      expect(source).toContain("requireSessionUser");
      expect(source).toContain('requireRole(actor, "admin")');
      expect(source).toContain("requireExistingUserId");
    });
  });

  describe("progress APIs", () => {
    it("POST /api/progress/attempts saves for the session user", () => {
      const source = readFileSync(join(API_ROOT, "progress/attempts/route.ts"), "utf8");
      expect(source).toContain("requireSessionUser");
      expect(source).toContain("saveCompletedAttempt");
      expect(source).toContain("session.id");
      expect(source).not.toContain("body.userId");
    });

    it("GET /api/progress/me requires a session", () => {
      const source = readFileSync(join(API_ROOT, "progress/me/route.ts"), "utf8");
      expect(source).toContain("requireSessionUser");
    });

    it("GET /api/progress/users/:userId uses assertCanViewProgress", () => {
      const source = readFileSync(join(API_ROOT, "progress/users/[userId]/route.ts"), "utf8");
      expect(source).toContain("requireSessionUser");
      expect(source).toContain("assertCanViewProgress");
    });
  });

  describe("avatar API", () => {
    it("avatars route requires a session and edit authorization on mutations", () => {
      const source = readFileSync(join(API_ROOT, "avatars/[userId]/route.ts"), "utf8");
      expect(source).toContain("requireSessionUser");
      expect(source).toContain("assertCanViewAvatar");
      expect(source).toContain("assertCanEditAvatar");
    });
  });

  describe("intentionally public preference APIs", () => {
    it.each([
      "app/api/health/route.ts",
      "app/api/locale/route.ts",
      "app/api/theme/route.ts",
    ] as const)("%s stays public (no requireSessionUser)", (routePath) => {
      const source = readFileSync(join(REPO_ROOT, routePath), "utf8");
      expect(source).not.toContain("requireSessionUser");
    });
  });
});
