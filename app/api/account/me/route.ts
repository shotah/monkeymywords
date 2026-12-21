import { json } from "@/lib/http";
import { jsonError, requireSessionUser } from "@/lib/access";
import { userMustChangePassword } from "@/lib/must-change-password";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getAccountMe(request: Request) {
  try {
    const user = await requireSessionUser(request);
    const mustChangePassword = await userMustChangePassword(user.id);
    return json({
      id: user.id,
      role: user.role,
      image: user.image,
      mustChangePassword,
    });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAccountMe);
