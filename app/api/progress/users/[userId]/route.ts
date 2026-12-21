import { json } from "@/lib/http";
import { assertCanViewProgress, jsonError, requireSessionUser } from "@/lib/access";
import { loadProgressSummary } from "@/lib/progress";
import { withApiRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ userId: string }> };

async function getProgressUser(request: Request, context: RouteContext) {
  try {
    const session = await requireSessionUser(request);
    const { userId } = await context.params;
    await assertCanViewProgress(session, userId);
    return json(await loadProgressSummary(userId));
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getProgressUser);
