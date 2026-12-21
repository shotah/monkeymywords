import { json } from "@/lib/http";
import { jsonError, newId, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { categories } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { asc } from "drizzle-orm";

type CreateCategoryBody = { name?: string };

async function getAdminCategories(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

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

async function postAdminCategories(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const body = (await request.json()) as CreateCategoryBody;
    const name = body.name?.trim();
    if (!name) {
      return json({ error: "name is required" }, { status: 400 });
    }

    const id = newId();
    await getDb().insert(categories).values({ id, name });

    return json({ category: { id, name } }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAdminCategories);
export const POST = withApiRateLimit(postAdminCategories);
