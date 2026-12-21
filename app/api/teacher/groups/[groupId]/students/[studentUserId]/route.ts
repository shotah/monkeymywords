import { json } from "@/lib/http";
import {
  HttpError,
  jsonError,
  requireExistingStudentUserId,
  requireRole,
  requireSessionUser,
  requireTeacherGroup,
} from "@/lib/access";
import { getDb } from "@/lib/db";
import { groupStudents } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { and, eq } from "drizzle-orm";

type RouteContext = { params: Promise<{ groupId: string; studentUserId: string }> };

async function deleteTeacherGroupStudent(request: Request, context: RouteContext) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");

    const { groupId, studentUserId } = await context.params;
    await requireTeacherGroup(teacher.id, groupId);
    await requireExistingStudentUserId(studentUserId);

    const result = await getDb()
      .delete(groupStudents)
      .where(
        and(eq(groupStudents.group_id, groupId), eq(groupStudents.student_user_id, studentUserId)),
      );

    if (result.meta.changes === 0) {
      throw new HttpError("Student is not in this group", 404);
    }

    return json({ groupId, studentUserId, removed: true });
  } catch (error) {
    return jsonError(error);
  }
}

export const DELETE = withApiRateLimit(deleteTeacherGroupStudent);
