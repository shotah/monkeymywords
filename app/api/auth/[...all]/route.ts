import { auth } from "@/lib/auth";
import {
  assertAdminUserMutationAllowed,
  getSessionUser,
  jsonError,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import {
  authSubpathAfterBase,
  isBetterAuthAdminSubpath,
  isBlockedBetterAuthPasswordPath,
  parseAdminHttpMutation,
} from "@/lib/auth-http-guard";
import { HttpError } from "@/lib/http-error";
import { assertPasswordChangeComplete, userMustChangePassword } from "@/lib/must-change-password";
import { withApiRateLimit } from "@/lib/rate-limit";

const BLOCKED_PASSWORD_ENDPOINT_MESSAGE =
  "Choosing another user's password via Better Auth HTTP is disabled. Use app account creation APIs.";

async function guardedHandler(request: Request): Promise<Response> {
  const subpath = authSubpathAfterBase(new URL(request.url).pathname);
  if (isBlockedBetterAuthPasswordPath(subpath, request.method)) {
    return jsonError(new HttpError(BLOCKED_PASSWORD_ENDPOINT_MESSAGE, 403));
  }

  if (isBetterAuthAdminSubpath(subpath)) {
    const actor = await getSessionUser(request);
    if (actor) {
      try {
        assertPasswordChangeComplete(await userMustChangePassword(actor.id));
      } catch (error) {
        return jsonError(error);
      }
    }
  }

  if (request.method === "POST") {
    let body: unknown = null;
    try {
      body = await request.clone().json();
    } catch {
      /* non-JSON POST; Better Auth handler will validate */
    }

    const mutation = parseAdminHttpMutation(subpath, request.method, body);
    if (mutation) {
      try {
        const actor = await requireSessionUser(request);
        requireRole(actor, "admin");
        await assertAdminUserMutationAllowed(mutation);
      } catch (error) {
        return jsonError(error);
      }
    }
  }

  return auth.handler(request);
}

export const GET = withApiRateLimit(guardedHandler);
export const POST = withApiRateLimit(guardedHandler);
