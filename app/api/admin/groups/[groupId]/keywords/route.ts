import { json } from "@/lib/http";
import { env } from "cloudflare:workers";
import { jsonError, normalizeKeyword, requireRole, requireSessionUser } from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

type SetKeywordsBody = { keywords?: string[] };

async function putGroupKeywords(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");
    const { groupId } = await context.params;

    const body = (await request.json()) as SetKeywordsBody;
    const keywords = (body.keywords ?? []).map(normalizeKeyword).filter((k) => k.length > 0);
    const uniqueKeywords = [...new Set(keywords)];

    const group = await env.DB.prepare("SELECT id FROM groups WHERE id = ?").bind(groupId).first();
    if (!group) {
      return json({ error: "Group not found" }, { status: 404 });
    }

    await env.DB.prepare("DELETE FROM group_keywords WHERE group_id = ?").bind(groupId).run();

    if (uniqueKeywords.length > 0) {
      await env.DB.batch(
        uniqueKeywords.map((keyword) =>
          env.DB.prepare("INSERT INTO group_keywords (group_id, keyword) VALUES (?, ?)").bind(
            groupId,
            keyword,
          ),
        ),
      );
    }

    return json({ groupId, keywords: uniqueKeywords });
  } catch (error) {
    return jsonError(error);
  }
}

export const PUT = withApiRateLimit(putGroupKeywords);
