import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ACCESS_SOURCE = readFileSync(join(import.meta.dirname, "../lib/access.ts"), "utf8");

describe("lib/access.ts authorization source contract", () => {
  it("treats banned Better Auth users as unauthenticated in getSessionUser", () => {
    expect(ACCESS_SOURCE).toContain("if (isUserBanned(rawUser)) return null");
  });

  it("requireSessionUser rejects missing session with 401", () => {
    expect(ACCESS_SOURCE).toContain('throw new HttpError("Unauthorized", 401)');
    expect(ACCESS_SOURCE).toMatch(/if\s*\(!user\)\s*throw new HttpError\("Unauthorized", 401\)/);
  });

  it("requireSessionUser enforces must-change password on non-exempt API paths", () => {
    expect(ACCESS_SOURCE).toContain("isApiExemptFromMustChangePassword(pathname)");
    expect(ACCESS_SOURCE).toContain("assertPasswordChangeComplete");
  });

  it("requireRole rejects wrong roles with 403 Forbidden", () => {
    expect(ACCESS_SOURCE).toMatch(
      /export function requireRole[\s\S]*?throw new HttpError\("Forbidden", 403\)/,
    );
  });

  it("requireTeacherGroup rejects non-owned groups with 403 Forbidden", () => {
    expect(ACCESS_SOURCE).toMatch(
      /export async function requireTeacherGroup[\s\S]*?throw new HttpError\("Forbidden", 403\)/,
    );
    expect(ACCESS_SOURCE).toContain("teacherOwnsGroup");
  });

  it("avatar helpers block students from editing and use studentInTeacherGroup for teachers", () => {
    expect(ACCESS_SOURCE).toContain("export async function assertCanViewAvatar");
    expect(ACCESS_SOURCE).toContain("export async function assertCanEditAvatar");
    expect(ACCESS_SOURCE).toMatch(
      /assertCanEditAvatar[\s\S]*?if \(actor\.role === "student"\)[\s\S]*?throw new HttpError\("Forbidden", 403\)/,
    );
    expect(ACCESS_SOURCE).toContain("studentInTeacherGroup");
  });

  it("keeps requireExistingStudentUserId for teacher student routes", () => {
    expect(ACCESS_SOURCE).toContain("export async function requireExistingStudentUserId");
    expect(ACCESS_SOURCE).toMatch(
      /requireExistingStudentUserId[\s\S]*?throw new HttpError\("Student not found", 404\)/,
    );
  });

  it("requireExistingUserId allows any role and throws 404 when the user is missing", () => {
    expect(ACCESS_SOURCE).toContain("export async function requireExistingUserId");
    expect(ACCESS_SOURCE).toMatch(
      /export async function requireExistingUserId[\s\S]*?throw new HttpError\("User not found", 404\)/,
    );
  });

  it("learnerInTeacherGroup reuses the teacher-group membership join", () => {
    expect(ACCESS_SOURCE).toContain("export async function learnerInTeacherGroup");
    expect(ACCESS_SOURCE).toMatch(
      /export async function studentInTeacherGroup[\s\S]*?return learnerInTeacherGroup/,
    );
  });

  it("assertCanViewProgress allows self/admin/group teacher and throws 403/404", () => {
    expect(ACCESS_SOURCE).toContain("export async function assertCanViewProgress");
    expect(ACCESS_SOURCE).toMatch(
      /export async function assertCanViewProgress[\s\S]*?requireTargetUserRole/,
    );
    expect(ACCESS_SOURCE).toMatch(
      /export async function assertCanViewProgress[\s\S]*?learnerInTeacherGroup/,
    );
    expect(ACCESS_SOURCE).toMatch(
      /export async function assertCanViewProgress[\s\S]*?throw new HttpError\("Forbidden", 403\)/,
    );
    expect(ACCESS_SOURCE).toMatch(
      /async function requireTargetUserRole[\s\S]*?throw new HttpError\("User not found", 404\)/,
    );
  });
});
