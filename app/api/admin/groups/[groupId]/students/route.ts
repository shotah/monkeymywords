import { json } from "@/lib/http";
import { jsonError, requireExistingUserId, requireRole, requireSessionUser } from "@/lib/access";
import { getDb } from "@/lib/db";
import { groups, groupStudents } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";

type AddLearnerBody = {
  userId?: string;
};

async function postGroupLearner(
  request: Request,
  context: { params: Promise<{ groupId: string }> },
) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");
    const { groupId } = await context.params;
    const body = (await request.json()) as AddLearnerBody;
    const userId = body.userId?.trim();
    if (!userId) {
      return json({ error: "userId is required" }, { status: 400 });
    }

    const db = getDb();
    const group = await db
      .select({ id: groups.id })
      .from(groups)
      .where(eq(groups.id, groupId))
      .get();
    if (!group) {
      return json({ error: "Group not found" }, { status: 404 });
    }

    await requireExistingUserId(userId);

    await db
      .insert(groupStudents)
      .values({ group_id: groupId, student_user_id: userId })
      .onConflictDoNothing();

    return json({ groupId, userId, studentUserId: userId }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withApiRateLimit(postGroupLearner);
