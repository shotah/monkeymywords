import { json } from "@/lib/http";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { groupKeywords, groups, groupStudents, groupTeachers, user } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { asc, eq } from "drizzle-orm";

async function getTeacherGroups(request: Request) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");

    const db = getDb();
    const groupRows = await db
      .select({
        id: groups.id,
        name: groups.name,
        created_at: groups.created_at,
      })
      .from(groups)
      .innerJoin(groupTeachers, eq(groupTeachers.group_id, groups.id))
      .where(eq(groupTeachers.teacher_user_id, teacher.id))
      .orderBy(asc(groups.name));

    const groupsWithDetails = await Promise.all(
      groupRows.map(async (group) => {
        const keywords = await db
          .select({ keyword: groupKeywords.keyword })
          .from(groupKeywords)
          .where(eq(groupKeywords.group_id, group.id))
          .orderBy(asc(groupKeywords.keyword));

        const students = await db
          .select({
            id: user.id,
            name: user.name,
            email: user.email,
            image: user.image,
          })
          .from(groupStudents)
          .innerJoin(user, eq(user.id, groupStudents.student_user_id))
          .where(eq(groupStudents.group_id, group.id))
          .orderBy(asc(user.name));

        return {
          ...group,
          keywords: keywords.map((k) => k.keyword),
          students,
        };
      }),
    );

    return json({ groups: groupsWithDetails });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getTeacherGroups);
