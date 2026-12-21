import { json } from "@/lib/http";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { groups, groupTeachers } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

type AssignTeacherBody = { teacherUserId?: string };

async function putGroupTeacher(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");
    const { groupId } = await context.params;
    const body = (await request.json()) as AssignTeacherBody;
    const teacherUserId = body.teacherUserId?.trim();
    if (!teacherUserId) {
      return json({ error: "teacherUserId is required" }, { status: 400 });
    }

    const db = getDb();
    const group = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .get();
    if (!group) {
      return json({ error: "Group not found" }, { status: 404 });
    }

    await db.delete(groupTeachers).where(eq(groupTeachers.group_id, groupId));
    await db.insert(groupTeachers).values({ group_id: groupId, teacher_user_id: teacherUserId });

    return json({ groupId, teacherUserId });
  } catch (error) {
    return jsonError(error);
  }
}

export const PUT = withApiRateLimit(putGroupTeacher);
