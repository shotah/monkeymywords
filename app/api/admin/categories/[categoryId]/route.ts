import { json } from "@/lib/http";
import { HttpError, jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

type RouteContext = { params: Promise<{ categoryId: string }> };

async function deleteAdminCategory(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { categoryId } = await context.params;
    const result = await getDb().delete(categories).where(eq(categories.id, categoryId));

    if (result.meta.changes === 0) {
      throw new HttpError("Category not found", 404);
    }

    return json({ categoryId, deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}

export const DELETE = withApiRateLimit(deleteAdminCategory);
