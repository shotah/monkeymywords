import { json } from "@/lib/http";
import { jsonError, requireRole, requireSessionUser, requireTeacherGroup } from "@/lib/access";
import { loadTeacherGroupProgress } from "@/lib/progress";
import { withApiRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ groupId: string }> };

async function getTeacherGroupProgress(request: Request, context: RouteContext) {
  try {
    const teacher = await requireSessionUser(request);
    requireRole(teacher, "teacher");
    const { groupId } = await context.params;
    await requireTeacherGroup(teacher.id, groupId);
    return json(await loadTeacherGroupProgress(teacher.id, groupId));
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getTeacherGroupProgress);
