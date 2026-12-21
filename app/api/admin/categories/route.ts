import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, newId, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

type CreateCategoryBody = { name?: string };

async function getAdminCategories(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { results: categories } = await env.DB.prepare(
      `SELECT id, name, created_at FROM categories ORDER BY name`,
    ).all<{ id: string; name: string; created_at: number }>();

    return json({ categories });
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
    await env.DB.prepare("INSERT INTO categories (id, name) VALUES (?, ?)").bind(id, name).run();

    return json({ category: { id, name } }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAdminCategories);
export const POST = withApiRateLimit(postAdminCategories);
