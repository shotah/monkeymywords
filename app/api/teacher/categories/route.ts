import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getTeacherCategories(request: Request) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");

    const { results: categories } = await env.DB.prepare(
      `SELECT id, name, created_at FROM categories ORDER BY name`,
    ).all<{ id: string; name: string; created_at: number }>();

    return json({ categories });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getTeacherCategories);
