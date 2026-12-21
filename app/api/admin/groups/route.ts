import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, newId, normalizeKeyword, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

type CreateGroupBody = {
  name?: string;
  keywords?: string[];
  teacherUserId?: string;
  studentUserId?: string;
};

async function getAdminGroups(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { results: groupRows } = await env.DB.prepare(
      `SELECT id, name, created_at FROM groups ORDER BY name`,
    ).all<{ id: string; name: string; created_at: number }>();

    const groups = await Promise.all(
      groupRows.map(async (group) => {
        const { results: keywords } = await env.DB.prepare(
          "SELECT keyword FROM group_keywords WHERE group_id = ? ORDER BY keyword",
        )
          .bind(group.id)
          .all<{ keyword: string }>();

        const { results: teachers } = await env.DB.prepare(
          `SELECT u.id, u.name, u.email
           FROM group_teachers gt
           INNER JOIN user u ON u.id = gt.teacher_user_id
           WHERE gt.group_id = ?
           ORDER BY u.name`,
        )
          .bind(group.id)
          .all<{ id: string; name: string; email: string }>();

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
          teachers,
          students,
        };
      }),
    );

    return json({ groups });
  } catch (error) {
    return jsonError(error);
  }
}

async function postAdminGroups(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const body = (await request.json()) as CreateGroupBody;
    const name = body.name?.trim();
    if (!name) {
      return json({ error: "name is required" }, { status: 400 });
    }

    const groupId = newId();
    const keywords = (body.keywords ?? []).map(normalizeKeyword).filter((k) => k.length > 0);
    const uniqueKeywords = [...new Set(keywords)];

    const statements = [
      env.DB.prepare("INSERT INTO groups (id, name) VALUES (?, ?)").bind(groupId, name),
      ...uniqueKeywords.map((keyword) =>
        env.DB.prepare("INSERT INTO group_keywords (group_id, keyword) VALUES (?, ?)").bind(
          groupId,
          keyword,
        ),
      ),
    ];

    if (body.teacherUserId) {
      statements.push(
        env.DB.prepare("INSERT INTO group_teachers (group_id, teacher_user_id) VALUES (?, ?)").bind(
          groupId,
          body.teacherUserId,
        ),
      );
    }
    if (body.studentUserId) {
      statements.push(
        env.DB.prepare("INSERT INTO group_students (group_id, student_user_id) VALUES (?, ?)").bind(
          groupId,
          body.studentUserId,
        ),
      );
    }

    await env.DB.batch(statements);

    return json(
      {
        group: {
          id: groupId,
          name,
          keywords: uniqueKeywords,
          teacherUserId: body.teacherUserId ?? null,
          studentUserId: body.studentUserId ?? null,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAdminGroups);
export const POST = withApiRateLimit(postAdminGroups);
