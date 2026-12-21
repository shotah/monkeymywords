import { json } from "@/lib/http";
import { auth } from "@/lib/auth";
import {
  assertCanRemoveUnbannedAdmin,
  assertNotSuperAdminTarget,
  jsonError,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ userId: string }> };

async function postBanUser(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { userId } = await context.params;
    if (userId === actor.id) {
      return json({ error: "You cannot ban yourself" }, { status: 400 });
    }

    await assertNotSuperAdminTarget(userId);
    await assertCanRemoveUnbannedAdmin(userId);

    const result = await auth.api.banUser({
      body: { userId },
      headers: request.headers,
    });

    return json({ user: result.user });
  } catch (error) {
    return jsonError(error);
  }
}

async function deleteBanUser(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { userId } = await context.params;

    const result = await auth.api.unbanUser({
      body: { userId },
      headers: request.headers,
    });

    return json({ user: result.user });
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withApiRateLimit(postBanUser);
export const DELETE = withApiRateLimit(deleteBanUser);
