import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, requireRole, requireSessionUser, studentInTeacherGroup } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

type AssignCategoryBody = { categoryId?: string };

async function postStudentCategory(
  request: Request,
  context: { params: Promise<{ studentUserId: string }> },
) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");
    const { studentUserId } = await context.params;

    if (!(await studentInTeacherGroup(teacher.id, studentUserId))) {
      return json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as AssignCategoryBody;
    const categoryId = body.categoryId?.trim();
    if (!categoryId) {
      return json({ error: "categoryId is required" }, { status: 400 });
    }

    const category = await env.DB.prepare("SELECT id, name FROM categories WHERE id = ?")
      .bind(categoryId)
      .first<{ id: string; name: string }>();
    if (!category) {
      return json({ error: "Category not found" }, { status: 404 });
    }

    await env.DB.prepare(
      `INSERT INTO student_categories (student_user_id, category_id, assigned_by_user_id)
       VALUES (?, ?, ?)
       ON CONFLICT(student_user_id, category_id) DO UPDATE SET assigned_by_user_id = excluded.assigned_by_user_id`,
    )
      .bind(studentUserId, categoryId, teacher.id)
      .run();

    return json({
      studentUserId,
      category,
      assignedByUserId: teacher.id,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withApiRateLimit(postStudentCategory);
