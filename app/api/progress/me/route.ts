import { json } from "@/lib/http";
import { jsonError, requireSessionUser } from "@/lib/access";
import { loadProgressSummary } from "@/lib/progress";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getProgressMe(request: Request) {
  try {
    const session = await requireSessionUser(request);
    return json(await loadProgressSummary(session.id));
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getProgressMe);
