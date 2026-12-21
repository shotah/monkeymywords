import { json } from "@/lib/http";
import { auth } from "@/lib/auth";
import {
  assertCanRemoveUnbannedAdmin,
  assertNotSuperAdminTarget,
  jsonError,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import { deleteAvatarObject } from "@/lib/avatar-storage";
import { withApiRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ userId: string }> };

async function deleteAdminUser(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const { userId } = await context.params;
    if (userId === actor.id) {
      return json({ error: "You cannot delete yourself" }, { status: 400 });
    }

    await assertNotSuperAdminTarget(userId);
    await assertCanRemoveUnbannedAdmin(userId);

    const result = await auth.api.removeUser({
      body: { userId },
      headers: request.headers,
    });

    try {
      await deleteAvatarObject(userId);
    } catch (avatarError) {
      console.error("Failed to delete avatar object for removed user", userId, avatarError);
    }

    return json(result);
  } catch (error) {
    return jsonError(error);
  }
}

export const DELETE = withApiRateLimit(deleteAdminUser);
