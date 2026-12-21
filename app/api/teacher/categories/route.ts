import { json } from "@/lib/http";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { asc } from "drizzle-orm";

async function getTeacherCategories(request: Request) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");

    const categoryRows = await getDb()
      .select({
        id: categories.id,
        name: categories.name,
        created_at: categories.created_at,
      })
      .from(categories)
      .orderBy(asc(categories.name));

    return json({ categories: categoryRows });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getTeacherCategories);
