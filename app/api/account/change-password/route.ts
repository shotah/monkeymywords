import { json } from "@/lib/http";
import { auth } from "@/lib/auth";
import { jsonError, requirePasswordMinLength, requireSessionUser } from "@/lib/access";
import { clearMustChangePassword } from "@/lib/must-change-password";
import { withApiRateLimit } from "@/lib/rate-limit";

type ChangePasswordBody = {
  currentPassword?: string;
  newPassword?: string;
};

async function postChangePassword(request: Request) {
  try {
    const user = await requireSessionUser(request);
    const body = (await request.json()) as ChangePasswordBody;
    const currentPassword = body.currentPassword ?? "";
    const newPassword = body.newPassword ?? "";

    if (!currentPassword || !newPassword) {
      return json({ error: "currentPassword and newPassword are required" }, { status: 400 });
    }

    requirePasswordMinLength(newPassword);

    await auth.api.changePassword({
      body: { currentPassword, newPassword },
      headers: request.headers,
    });

    await clearMustChangePassword(user.id);

    return json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}

export const POST = withApiRateLimit(postChangePassword);
