import { json } from "@/lib/http";
import {
  HttpError,
  jsonError,
  normalizeKeyword,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import { getDb } from "@/lib/db";
import { groupKeywords, groups } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import type { BatchItem } from "drizzle-orm/batch";
import { eq } from "drizzle-orm";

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

    const db = getDb();
    const group = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .get();
    if (!group) {
      return json({ error: "Group not found" }, { status: 404 });
    }

    await db.delete(groupKeywords).where(eq(groupKeywords.group_id, groupId));

    if (uniqueKeywords.length > 0) {
      const inserts = uniqueKeywords.map((keyword) =>
        db.insert(groupKeywords).values({ group_id: groupId, keyword }),
      ) satisfies BatchItem<"sqlite">[];
      const [first, ...rest] = inserts;
      if (!first) {
        throw new HttpError("Failed to update keywords", 500);
      }
      await db.batch([first, ...rest]);
    }

    return json({ groupId, keywords: uniqueKeywords });
  } catch (error) {
    return jsonError(error);
  }
}

export const PUT = withApiRateLimit(putGroupKeywords);
