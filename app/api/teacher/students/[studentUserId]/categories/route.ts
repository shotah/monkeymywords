import { json } from "@/lib/http";
import { jsonError, requireRole, requireSessionUser, studentInTeacherGroup } from "@/lib/access";
import { getDb } from "@/lib/db";
import { categories, studentCategories } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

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

    const db = getDb();
    const category = await db
      .select({ id: categories.id, name: categories.name })
      .from(categories)
      .where(eq(categories.id, categoryId))
      .get();
    if (!category) {
      return json({ error: "Category not found" }, { status: 404 });
    }

    await db
      .insert(studentCategories)
      .values({
        student_user_id: studentUserId,
        category_id: categoryId,
        assigned_by_user_id: teacher.id,
      })
      .onConflictDoUpdate({
        target: [studentCategories.student_user_id, studentCategories.category_id],
        set: { assigned_by_user_id: teacher.id },
      });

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
