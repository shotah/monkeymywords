import { json } from "@/lib/http";
import { jsonError, requireRole, requireSessionUser } from "@/lib/access";
import { loadTeacherProgressRollup } from "@/lib/progress";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getTeacherProgress(request: Request) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");
    return json(await loadTeacherProgressRollup(teacher.id));
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getTeacherProgress);
