import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getStudentMe(request: Request) {
  try {
    const student = await requireSessionUser(request);
    requireRole(student, "student");

    const { results: groupRows } = await env.DB.prepare(
      `SELECT g.id, g.name, g.created_at
       FROM groups g
       INNER JOIN group_students gs ON gs.group_id = g.id
       WHERE gs.student_user_id = ?
       ORDER BY g.name`,
    )
      .bind(student.id)
      .all<{ id: string; name: string; created_at: number }>();

    const groups = await Promise.all(
      groupRows.map(async (group) => {
        const { results: keywords } = await env.DB.prepare(
          "SELECT keyword FROM group_keywords WHERE group_id = ? ORDER BY keyword",
        )
          .bind(group.id)
          .all<{ keyword: string }>();
        return { ...group, keywords: keywords.map((k) => k.keyword) };
      }),
    );

    const { results: categories } = await env.DB.prepare(
      `SELECT c.id, c.name
       FROM student_categories sc
       INNER JOIN categories c ON c.id = sc.category_id
       WHERE sc.student_user_id = ?
       ORDER BY c.name`,
    )
      .bind(student.id)
      .all<{ id: string; name: string }>();

    return json({
      student: {
        id: student.id,
        email: student.email,
        name: student.name,
      },
      groups,
      categories,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getStudentMe);
