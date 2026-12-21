import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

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

    const group = await env.DB.prepare("SELECT id FROM groups WHERE id = ?").bind(groupId).first();
    if (!group) {
      return json({ error: "Group not found" }, { status: 404 });
    }

    await env.DB.prepare("DELETE FROM group_teachers WHERE group_id = ?").bind(groupId).run();
    await env.DB.prepare("INSERT INTO group_teachers (group_id, teacher_user_id) VALUES (?, ?)")
      .bind(groupId, teacherUserId)
      .run();

    return json({ groupId, teacherUserId });
  } catch (error) {
    return jsonError(error);
  }
}

export const PUT = withApiRateLimit(putGroupTeacher);
