import { json } from "@/lib/http";
import { getDb } from "@/lib/db";
import {
  categories,
  groupKeywords,
  groups,
  groupStudents,
  studentCategories,
  user,
} from "@/lib/db/schema";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";
import { asc, eq } from "drizzle-orm";

async function getStudentMe(request: Request) {
  try {
    const student = await requireSessionUser(request);
    requireRole(student, "student");

    const db = getDb();
    const groupRows = await db
      .select({
        id: groups.id,
        name: groups.name,
        created_at: groups.created_at,
      })
      .from(groups)
      .innerJoin(groupStudents, eq(groupStudents.group_id, groups.id))
      .where(eq(groupStudents.student_user_id, student.id))
      .orderBy(asc(groups.name));

    const groupsWithKeywords = await Promise.all(
      groupRows.map(async (group) => {
        const keywords = await db
          .select({ keyword: groupKeywords.keyword })
          .from(groupKeywords)
          .where(eq(groupKeywords.group_id, group.id))
          .orderBy(asc(groupKeywords.keyword));
        return { ...group, keywords: keywords.map((k) => k.keyword) };
      }),
    );

    const categoryRows = await db
      .select({
        id: categories.id,
        name: categories.name,
      })
      .from(studentCategories)
      .innerJoin(categories, eq(categories.id, studentCategories.category_id))
      .where(eq(studentCategories.student_user_id, student.id))
      .orderBy(asc(categories.name));

    const imageRow = await db
      .select({ image: user.image })
      .from(user)
      .where(eq(user.id, student.id))
      .get();

    return json({
      student: {
        id: student.id,
        email: student.email,
        name: student.name,
        image: imageRow?.image ?? null,
      },
      groups: groupsWithKeywords,
      categories: categoryRows,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getStudentMe);
