import { APIError } from "@better-auth/core/error";
import { and, eq } from "drizzle-orm";
import { auth } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { groupStudents, groupTeachers, superAdmin, user } from "@/lib/db/schema";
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
  image: string | null;
};

const SUPER_ADMIN_ROW_ID = 1;

/** User id of the seeded super admin (from D1 `super_admin` table). */
export async function getSuperAdminUserId(): Promise<string | null> {
  const row = await getDb()
    .select({ user_id: superAdmin.user_id })
    .from(superAdmin)
    .where(eq(superAdmin.id, SUPER_ADMIN_ROW_ID))
    .get();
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
  const results = await getDb()
    .select({ role: user.role, banned: user.banned, banExpires: user.banExpires })
    .from(user)
    .all();

  let count = 0;
  for (const row of results) {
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
  const row = await getDb()
    .select({ role: user.role, banned: user.banned, banExpires: user.banExpires })
    .from(user)
    .where(eq(user.id, targetUserId))
    .get();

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
  const row = await getDb()
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, studentUserId))
    .get();

  if (!row) {
    throw new HttpError("Student not found", 404);
  }
  if (primaryRole(row.role) !== "student") {
    throw new HttpError("User is not a student", 400);
  }
}

/** Target user exists. Any role is allowed. */
export async function requireExistingUserId(userId: string): Promise<void> {
  const row = await getDb().select({ id: user.id }).from(user).where(eq(user.id, userId)).get();

  if (!row) {
    throw new HttpError("User not found", 404);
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
  const image =
    typeof session.user.image === "string" && session.user.image.length > 0
      ? session.user.image
      : null;
  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
    image,
  };
}

async function requireTargetUserRole(targetUserId: string): Promise<AppRole> {
  const row = await getDb()
    .select({ role: user.role })
    .from(user)
    .where(eq(user.id, targetUserId))
    .get();

  if (!row) {
    throw new HttpError("User not found", 404);
  }

  const role = primaryRole(row.role);
  if (!role) {
    throw new HttpError("User not found", 404);
  }

  return role;
}

export async function assertCanViewAvatar(actor: SessionUser, targetUserId: string): Promise<void> {
  if (actor.id === targetUserId) {
    await requireTargetUserRole(targetUserId);
    return;
  }

  const targetRole = await requireTargetUserRole(targetUserId);

  if (actor.role === "admin") {
    return;
  }

  if (actor.role === "teacher") {
    if (targetRole === "student" && (await studentInTeacherGroup(actor.id, targetUserId))) {
      return;
    }
    throw new HttpError("Forbidden", 403);
  }

  throw new HttpError("Forbidden", 403);
}

export async function assertCanViewProgress(
  actor: SessionUser,
  targetUserId: string,
): Promise<void> {
  if (actor.id === targetUserId) {
    await requireTargetUserRole(targetUserId);
    return;
  }

  await requireTargetUserRole(targetUserId);

  if (actor.role === "admin") {
    return;
  }

  if (actor.role === "teacher" && (await learnerInTeacherGroup(actor.id, targetUserId))) {
    return;
  }

  throw new HttpError("Forbidden", 403);
}

export async function assertCanEditAvatar(actor: SessionUser, targetUserId: string): Promise<void> {
  if (actor.role === "student") {
    throw new HttpError("Forbidden", 403);
  }

  const targetRole = await requireTargetUserRole(targetUserId);

  if (actor.role === "admin") {
    return;
  }

  if (actor.id === targetUserId) {
    return;
  }

  if (targetRole !== "student") {
    throw new HttpError("Forbidden", 403);
  }

  if (!(await studentInTeacherGroup(actor.id, targetUserId))) {
    throw new HttpError("Forbidden", 403);
  }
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
  const row = await getDb()
    .select({ group_id: groupTeachers.group_id })
    .from(groupTeachers)
    .where(
      and(eq(groupTeachers.group_id, groupId), eq(groupTeachers.teacher_user_id, teacherUserId)),
    )
    .get();
  return row !== undefined;
}

/** Teacher owns a group that contains this learner. The member may be any role. */
export async function learnerInTeacherGroup(
  teacherUserId: string,
  learnerUserId: string,
): Promise<boolean> {
  const row = await getDb()
    .select({ group_id: groupStudents.group_id })
    .from(groupStudents)
    .innerJoin(groupTeachers, eq(groupTeachers.group_id, groupStudents.group_id))
    .where(
      and(
        eq(groupTeachers.teacher_user_id, teacherUserId),
        eq(groupStudents.student_user_id, learnerUserId),
      ),
    )
    .get();
  return row !== undefined;
}

export async function studentInTeacherGroup(
  teacherUserId: string,
  studentUserId: string,
): Promise<boolean> {
  return learnerInTeacherGroup(teacherUserId, studentUserId);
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
