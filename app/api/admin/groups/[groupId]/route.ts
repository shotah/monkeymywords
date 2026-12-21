import { json } from "@/lib/http";
import { HttpError, jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { groups } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

type RouteContext = { params: Promise<{ groupId: string }> };

async function deleteAdminGroup(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { groupId } = await context.params;
    const result = await getDb().delete(groups).where(eq(groups.id, groupId));

    if (result.meta.changes === 0) {
      throw new HttpError("Group not found", 404);
    }

    return json({ groupId, deleted: true });
  } catch (error) {
    return jsonError(error);
  }
}

export const DELETE = withApiRateLimit(deleteAdminGroup);
