import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getTeacherGroups(request: Request) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");

    const { results: groupRows } = await env.DB.prepare(
      `SELECT g.id, g.name, g.created_at
       FROM groups g
       INNER JOIN group_teachers gt ON gt.group_id = g.id
       WHERE gt.teacher_user_id = ?
       ORDER BY g.name`,
    )
      .bind(teacher.id)
      .all<{ id: string; name: string; created_at: number }>();

    const groups = await Promise.all(
      groupRows.map(async (group) => {
        const { results: keywords } = await env.DB.prepare(
          "SELECT keyword FROM group_keywords WHERE group_id = ? ORDER BY keyword",
        )
          .bind(group.id)
          .all<{ keyword: string }>();

        const { results: students } = await env.DB.prepare(
          `SELECT u.id, u.name, u.email
           FROM group_students gs
           INNER JOIN user u ON u.id = gs.student_user_id
           WHERE gs.group_id = ?
           ORDER BY u.name`,
        )
          .bind(group.id)
          .all<{ id: string; name: string; email: string }>();

        return {
          ...group,
          keywords: keywords.map((k) => k.keyword),
          students,
        };
      }),
    );

    return json({ groups });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getTeacherGroups);
