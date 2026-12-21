import { APIError } from "@better-auth/core/error";
import { env } from "cloudflare:workers";
import { auth } from "@/lib/auth";
import {
  assertLastUnbannedAdminRemains,
  assertNotSuperAdminUser,
  isUnbannedAdmin,
  isUserBanned,
} from "@/lib/auth-policy";
import type { AdminHttpMutation } from "@/lib/auth-http-guard";
import { HttpError } from "@/lib/http-error";
import {
  assertPasswordChangeComplete,
  isApiExemptFromMustChangePassword,
  userMustChangePassword,
} from "@/lib/must-change-password";
import { normalizeKeyword, primaryRole, type AppRole } from "@/lib/roles";

export {
  assertLastUnbannedAdminRemains,
  assertNotSuperAdminUser,
  isUserBanned,
  LAST_ADMIN_ERROR,
  requirePasswordMinLength,
  SUPER_ADMIN_ERROR,
} from "@/lib/auth-policy";
export { HttpError };
export { normalizeKeyword };

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: AppRole;
};

const SUPER_ADMIN_ROW_ID = 1;

/** User id of the seeded super admin (from D1 `super_admin` table). */
export async function getSuperAdminUserId(): Promise<string | null> {
  const row = await env.DB.prepare(`SELECT user_id FROM super_admin WHERE id = ? LIMIT 1`)
    .bind(SUPER_ADMIN_ROW_ID)
    .first<{ user_id: string }>();
  return row?.user_id ?? null;
}

export async function assertNotSuperAdminTarget(targetUserId: string): Promise<void> {
  const superAdminUserId = await getSuperAdminUserId();
  assertNotSuperAdminUser(superAdminUserId, targetUserId);
}

/** Blocks ban, demote, or delete for the super admin; last-admin rules for others. */
export async function assertAdminUserMutationAllowed(mutation: AdminHttpMutation): Promise<void> {
  if (!mutation) {
    return;
  }

  await assertNotSuperAdminTarget(mutation.targetUserId);

  if (mutation.kind === "ban" || mutation.kind === "demote" || mutation.kind === "delete") {
    await assertCanRemoveUnbannedAdmin(mutation.targetUserId);
  }
}

/** Active admins that are not banned (used for last-admin checks). */
export async function countUnbannedAdmins(): Promise<number> {
  const { results } = await env.DB.prepare(`SELECT role, banned, banExpires FROM user`).all<{
    role: string | null;
    banned: number | null;
    banExpires: string | null;
  }>();

  let count = 0;
  for (const row of results ?? []) {
    if (
      isUnbannedAdmin({
        role: row.role,
        banned: Boolean(row.banned),
        banExpires: row.banExpires,
      })
    ) {
      count += 1;
    }
  }
  return count;
}

/** Blocks ban or admin demote when it would leave zero active admins. */
export async function assertCanRemoveUnbannedAdmin(targetUserId: string): Promise<void> {
  const row = await env.DB.prepare(`SELECT role, banned, banExpires FROM user WHERE id = ? LIMIT 1`)
    .bind(targetUserId)
    .first<{
      role: string | null;
      banned: number | null;
      banExpires: string | null;
    }>();

  if (!row) {
    throw new HttpError("User not found", 404);
  }

  if (
    !isUnbannedAdmin({
      role: row.role,
      banned: Boolean(row.banned),
      banExpires: row.banExpires,
    })
  ) {
    return;
  }

  const count = await countUnbannedAdmins();
  assertLastUnbannedAdminRemains(count, true);
}

export async function requireExistingStudentUserId(studentUserId: string): Promise<void> {
  const row = await env.DB.prepare(`SELECT role FROM user WHERE id = ? LIMIT 1`)
    .bind(studentUserId)
    .first<{ role: string | null }>();

  if (!row) {
    throw new HttpError("Student not found", 404);
  }
  if (primaryRole(row.role) !== "student") {
    throw new HttpError("User is not a student", 400);
  }
}

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session?.user) return null;
  const rawUser = session.user as typeof session.user & {
    banned?: boolean | null;
    banExpires?: Date | string | null;
  };
  if (isUserBanned(rawUser)) return null;
  const role = primaryRole(session.user.role as string | undefined);
  if (!role) return null;
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
  };
}

export async function requireSessionUser(request: Request): Promise<SessionUser> {
  const user = await getSessionUser(request);
  if (!user) throw new HttpError("Unauthorized", 401);
  const pathname = new URL(request.url).pathname;
  if (!isApiExemptFromMustChangePassword(pathname)) {
    assertPasswordChangeComplete(await userMustChangePassword(user.id));
  }
  return user;
}

export function requireRole(user: SessionUser, ...roles: AppRole[]): void {
  if (!roles.includes(user.role)) {
    throw new HttpError("Forbidden", 403);
  }
}

export async function teacherOwnsGroup(teacherUserId: string, groupId: string): Promise<boolean> {
  const row = await env.DB.prepare(
    "SELECT 1 FROM group_teachers WHERE group_id = ? AND teacher_user_id = ? LIMIT 1",
  )
    .bind(groupId, teacherUserId)
    .first();
  return row !== null;
}

export async function studentInTeacherGroup(
  teacherUserId: string,
  studentUserId: string,
): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1
     FROM group_students gs
     INNER JOIN group_teachers gt ON gt.group_id = gs.group_id
     WHERE gt.teacher_user_id = ? AND gs.student_user_id = ?
     LIMIT 1`,
  )
    .bind(teacherUserId, studentUserId)
    .first();
  return row !== null;
}

export async function requireTeacherGroup(teacherUserId: string, groupId: string): Promise<void> {
  if (!(await teacherOwnsGroup(teacherUserId, groupId))) {
    throw new HttpError("Forbidden", 403);
  }
}

export function jsonError(error: unknown): Response {
  if (error instanceof HttpError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  if (error instanceof APIError) {
    const message = error.body?.message ?? error.message ?? "Request failed";
    const status = error.statusCode > 0 ? error.statusCode : 400;
    return Response.json({ error: message }, { status });
  }
  console.error(error);
  return Response.json({ error: "Internal Server Error" }, { status: 500 });
}

export function newId(): string {
  return crypto.randomUUID();
}
