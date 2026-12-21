import { describe, expect, it } from "vitest";
import {
  assertLastUnbannedAdminRemains,
  assertNotSuperAdminUser,
  isAdminDemotion,
  isUserBanned,
  requirePasswordMinLength,
  shouldRecoverSeededAdmin,
  SUPER_ADMIN_ERROR,
} from "@/lib/auth-policy";
import {
  assertSuperAdminPolicy,
  authSubpathAfterBase,
  isBetterAuthAdminSubpath,
  isBlockedBetterAuthPasswordPath,
  parseAdminHttpMutation,
} from "@/lib/auth-http-guard";
import { generatePassword, GENERATED_PASSWORD_LENGTH } from "@/lib/auth-policy";
import {
  assertPasswordChangeComplete,
  isApiExemptFromMustChangePassword,
  PASSWORD_CHANGE_REQUIRED_ERROR,
} from "@/lib/must-change-password-policy";
import { HttpError } from "@/lib/http-error";
import { normalizeKeyword, primaryRole } from "@/lib/roles";

describe("generatePassword", () => {
  it("returns a 16-character alphanumeric password", () => {
    const password = generatePassword();
    expect(password).toHaveLength(GENERATED_PASSWORD_LENGTH);
    expect(password).toMatch(/^[A-Za-z0-9]+$/);
  });
});

describe("isBetterAuthAdminSubpath", () => {
  it("detects Better Auth admin routes", () => {
    expect(isBetterAuthAdminSubpath("/admin/list-users")).toBe(true);
    expect(isBetterAuthAdminSubpath("/sign-in/email")).toBe(false);
  });
});

describe("isBlockedBetterAuthPasswordPath", () => {
  it("blocks create-user and set-user-password POST", () => {
    expect(isBlockedBetterAuthPasswordPath("/admin/create-user", "POST")).toBe(true);
    expect(isBlockedBetterAuthPasswordPath("/admin/set-user-password", "POST")).toBe(true);
    expect(isBlockedBetterAuthPasswordPath("/admin/ban-user", "POST")).toBe(false);
    expect(isBlockedBetterAuthPasswordPath("/admin/create-user", "GET")).toBe(false);
  });
});

describe("isApiExemptFromMustChangePassword", () => {
  it("allows sign-in, sign-out, session, change-password, and preferences", () => {
    expect(isApiExemptFromMustChangePassword("/api/account/change-password")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/account/me")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/auth/sign-in/email")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/auth/sign-out")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/auth/get-session")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/health")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/locale")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/theme")).toBe(true);
    expect(isApiExemptFromMustChangePassword("/api/admin/users")).toBe(false);
  });

  it("blocks role dashboards during must-change (403 via requireSessionUser)", () => {
    const blockedRoleApis = [
      "/api/admin/users",
      "/api/admin/groups",
      "/api/admin/categories",
      "/api/teacher/groups",
      "/api/teacher/categories",
      "/api/student/me",
    ];
    for (const path of blockedRoleApis) {
      expect(isApiExemptFromMustChangePassword(path)).toBe(false);
    }
  });

  it("blocks Better Auth admin HTTP during must-change", () => {
    expect(isApiExemptFromMustChangePassword("/api/auth/admin/ban-user")).toBe(false);
    expect(isApiExemptFromMustChangePassword("/api/auth/admin/set-role")).toBe(false);
  });
});

describe("assertPasswordChangeComplete", () => {
  it("allows access when password change is not required", () => {
    expect(() => assertPasswordChangeComplete(false)).not.toThrow();
  });

  it("returns 403 when password change is required (role APIs)", () => {
    expect(() => assertPasswordChangeComplete(true)).toThrow(HttpError);
    try {
      assertPasswordChangeComplete(true);
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(403);
      expect((error as HttpError).message).toBe(PASSWORD_CHANGE_REQUIRED_ERROR);
    }
  });
});

describe("normalizeKeyword", () => {
  it("lowercases and collapses whitespace", () => {
    expect(normalizeKeyword("  Group   A  ")).toBe("group a");
    expect(normalizeKeyword("Grade 5")).toBe("grade 5");
  });
});

describe("primaryRole", () => {
  it("picks the first comma-separated role", () => {
    expect(primaryRole("teacher,student")).toBe("teacher");
    expect(primaryRole("admin")).toBe("admin");
    expect(primaryRole("unknown")).toBeNull();
  });
});

describe("requirePasswordMinLength", () => {
  it("accepts passwords of at least 8 characters", () => {
    expect(() => requirePasswordMinLength("12345678")).not.toThrow();
  });

  it("rejects short passwords", () => {
    expect(() => requirePasswordMinLength("short")).toThrow(HttpError);
    try {
      requirePasswordMinLength("short");
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect((error as HttpError).status).toBe(400);
    }
  });
});

describe("isUserBanned", () => {
  it("treats active bans as blocked", () => {
    expect(isUserBanned({ banned: true })).toBe(true);
  });

  it("treats bans with a future expiry as blocked", () => {
    expect(
      isUserBanned({
        banned: true,
        banExpires: new Date(Date.now() + 60 * 60 * 1000),
      }),
    ).toBe(true);
    expect(
      isUserBanned({
        banned: true,
        banExpires: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      }),
    ).toBe(true);
  });

  it("ignores expired bans", () => {
    expect(
      isUserBanned({
        banned: true,
        banExpires: new Date(Date.now() - 60_000),
      }),
    ).toBe(false);
    expect(
      isUserBanned({
        banned: true,
        banExpires: new Date(Date.now() - 60_000).toISOString(),
      }),
    ).toBe(false);
  });

  it("ignores users who are not banned", () => {
    expect(isUserBanned({ banned: false })).toBe(false);
    expect(isUserBanned({ banned: null })).toBe(false);
    expect(isUserBanned({})).toBe(false);
  });
});

describe("primaryRole role gates (requireRole behavior)", () => {
  it("student primary role must not satisfy admin-only checks", () => {
    expect(primaryRole("student")).toBe("student");
    expect(["admin"].includes(primaryRole("student")!)).toBe(false);
  });

  it("teacher primary role must not satisfy admin-only checks", () => {
    expect(primaryRole("teacher")).toBe("teacher");
    expect(["admin"].includes(primaryRole("teacher")!)).toBe(false);
  });

  it("admin primary role satisfies admin checks", () => {
    const role = primaryRole("admin");
    expect(role).toBe("admin");
    expect(["admin"].includes(role!)).toBe(true);
  });
});

describe("shouldRecoverSeededAdmin", () => {
  const activeAdmin = {
    role: "admin",
    banned: false,
    banExpires: null,
  };

  it("skips recovery for an unbanned admin with credentials", () => {
    expect(shouldRecoverSeededAdmin(activeAdmin, true)).toBe(false);
  });

  it("recovers when credential account is missing", () => {
    expect(shouldRecoverSeededAdmin(activeAdmin, false)).toBe(true);
  });

  it("recovers when user is banned", () => {
    expect(shouldRecoverSeededAdmin({ role: "admin", banned: true, banExpires: null }, true)).toBe(
      true,
    );
  });

  it("recovers when user is demoted from admin", () => {
    expect(
      shouldRecoverSeededAdmin({ role: "teacher", banned: false, banExpires: null }, true),
    ).toBe(true);
  });
});

describe("isAdminDemotion", () => {
  it("detects demotion from admin", () => {
    expect(isAdminDemotion("teacher")).toBe(true);
    expect(isAdminDemotion("admin")).toBe(false);
    expect(isAdminDemotion(["admin", "teacher"])).toBe(false);
    expect(isAdminDemotion(undefined)).toBe(false);
  });
});

describe("assertNotSuperAdminUser", () => {
  it("blocks mutations on the super admin id", () => {
    expect(() => assertNotSuperAdminUser("id-1", "id-1")).toThrow(HttpError);
    try {
      assertNotSuperAdminUser("id-1", "id-1");
    } catch (error) {
      expect((error as HttpError).message).toBe(SUPER_ADMIN_ERROR);
    }
  });

  it("allows other users when super admin is set", () => {
    expect(() => assertNotSuperAdminUser("id-1", "id-2")).not.toThrow();
  });

  it("allows any user when super admin row is unset", () => {
    expect(() => assertNotSuperAdminUser(null, "id-1")).not.toThrow();
  });
});

describe("parseAdminHttpMutation", () => {
  it("parses ban-user", () => {
    expect(parseAdminHttpMutation("/admin/ban-user", "POST", { userId: "u1" })).toEqual({
      kind: "ban",
      targetUserId: "u1",
    });
  });

  it("parses set-role demotion", () => {
    expect(
      parseAdminHttpMutation("/admin/set-role", "POST", {
        userId: "u1",
        role: "student",
      }),
    ).toEqual({ kind: "demote", targetUserId: "u1" });
  });

  it("ignores non-demotion set-role", () => {
    expect(
      parseAdminHttpMutation("/admin/set-role", "POST", {
        userId: "u1",
        role: "admin",
      }),
    ).toBeNull();
  });

  it("parses update-user ban and demote in data", () => {
    expect(
      parseAdminHttpMutation("/admin/update-user", "POST", {
        userId: "u1",
        data: { banned: true },
      }),
    ).toEqual({ kind: "ban", targetUserId: "u1" });
    expect(
      parseAdminHttpMutation("/admin/update-user", "POST", {
        userId: "u1",
        data: { role: "teacher" },
      }),
    ).toEqual({ kind: "demote", targetUserId: "u1" });
  });
});

describe("assertSuperAdminPolicy", () => {
  it("blocks delete of super admin", () => {
    expect(() =>
      assertSuperAdminPolicy("super", {
        kind: "delete",
        targetUserId: "super",
      }),
    ).toThrow(HttpError);
  });
});

describe("authSubpathAfterBase", () => {
  it("strips the /api/auth prefix", () => {
    expect(authSubpathAfterBase("/api/auth/admin/ban-user")).toBe("/admin/ban-user");
  });
});

describe("assertLastUnbannedAdminRemains", () => {
  it("allows banning when multiple active admins exist", () => {
    expect(() => assertLastUnbannedAdminRemains(2, true)).not.toThrow();
  });

  it("rejects removing the last active admin", () => {
    expect(() => assertLastUnbannedAdminRemains(1, true)).toThrow(HttpError);
  });

  it("allows actions on non-admin targets", () => {
    expect(() => assertLastUnbannedAdminRemains(1, false)).not.toThrow();
  });
});
