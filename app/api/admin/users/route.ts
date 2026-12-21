import { json } from "@/lib/http";
import { createAppUserWithGeneratedPassword } from "@/lib/create-app-user";
import {
  getSuperAdminUserId,
  HttpError,
  jsonError,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import { env } from "cloudflare:workers";
import type { AppRole } from "@/lib/auth";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getAdminUsers(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const superAdminUserId = await getSuperAdminUserId();

    const { results: users } = await env.DB.prepare(
      `SELECT id, name, email, role, emailVerified, banned, createdAt
       FROM user
       ORDER BY name`,
    ).all<{
      id: string;
      name: string;
      email: string;
      role: string | null;
      emailVerified: number;
      banned: number | null;
      createdAt: string;
    }>();

    return json({
      users: (users ?? []).map((user) => ({
        ...user,
        superAdmin: superAdminUserId !== null && user.id === superAdminUserId,
      })),
    });
  } catch (error) {
    return jsonError(error);
  }
}

type CreateUserBody = {
  email?: string;
  password?: string;
  name?: string;
  role?: AppRole;
};

async function postAdminUsers(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const body = (await request.json()) as CreateUserBody;
    const email = body.email?.trim();
    const name = body.name?.trim();
    const role = body.role;

    if (body.password !== undefined && body.password !== "") {
      throw new HttpError(
        "password cannot be set when creating a user; a one-time password is generated server-side",
        400,
      );
    }

    if (!email || !name || !role) {
      return json({ error: "email, name, and role are required" }, { status: 400 });
    }
    if (role !== "admin" && role !== "teacher" && role !== "student") {
      return json({ error: "role must be admin, teacher, or student" }, { status: 400 });
    }

    const { user, password } = await createAppUserWithGeneratedPassword(request, {
      email,
      name,
      role,
    });

    return json({ user, password }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAdminUsers);
export const POST = withApiRateLimit(postAdminUsers);
