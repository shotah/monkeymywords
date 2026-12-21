import { json } from "@/lib/http";
import { readAvatarUploadBytes, validateAvatarImageBytes } from "@/lib/avatar-policy";
import { clearUserAvatar, getAvatarObject, putAvatarObject } from "@/lib/avatar-storage";
import {
  assertCanEditAvatar,
  assertCanViewAvatar,
  jsonError,
  requireSessionUser,
} from "@/lib/access";
import { withApiRateLimit } from "@/lib/rate-limit";

type RouteContext = { params: Promise<{ userId: string }> };

async function getAvatar(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    const { userId } = await context.params;
    await assertCanViewAvatar(actor, userId);

    const object = await getAvatarObject(userId);
    if (!object) {
      return json({ error: "Avatar not found" }, { status: 404 });
    }

    const headers = new Headers({
      "Content-Type": object.httpMetadata?.contentType ?? "application/octet-stream",
      "Cache-Control": "private, no-store",
    });
    if (object.httpEtag) {
      headers.set("ETag", object.httpEtag);
    }

    return new Response(object.body, { status: 200, headers });
  } catch (error) {
    return jsonError(error);
  }
}

async function putAvatar(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    const { userId } = await context.params;
    await assertCanEditAvatar(actor, userId);

    const bytes = await readAvatarUploadBytes(request);
    const validation = validateAvatarImageBytes(bytes);
    if (!validation.ok) {
      return json({ error: validation.error }, { status: 400 });
    }

    const image = await putAvatarObject(userId, bytes, validation.contentType);
    return json({ image });
  } catch (error) {
    return jsonError(error);
  }
}

async function deleteAvatar(request: Request, context: RouteContext) {
  try {
    const actor = await requireSessionUser(request);
    const { userId } = await context.params;
    await assertCanEditAvatar(actor, userId);

    await clearUserAvatar(userId);
    return json({ image: null });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAvatar);
export const PUT = withApiRateLimit(putAvatar);
export const DELETE = withApiRateLimit(deleteAvatar);
