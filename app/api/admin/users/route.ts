import { json } from "@/lib/http";
import { createAppUserWithGeneratedPassword } from "@/lib/create-app-user";
import {
  getSuperAdminUserId,
  HttpError,
  jsonError,
  requireRole,
  requireSessionUser,
} from "@/lib/access";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/schema";
import type { AppRole } from "@/lib/auth";
import { withApiRateLimit } from "@/lib/rate-limit";
import { asc } from "drizzle-orm";

async function getAdminUsers(request: Request) {
  try {
    const actor = await requireSessionUser(request);
    requireRole(actor, "admin");

    const superAdminUserId = await getSuperAdminUserId();

    const users = await getDb()
      .select({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        banned: user.banned,
        createdAt: user.createdAt,
        image: user.image,
      })
      .from(user)
      .orderBy(asc(user.name));

    return json({
      users: users.map((row) => ({
        ...row,
        superAdmin: superAdminUserId !== null && row.id === superAdminUserId,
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

    const { user: createdUser, password } = await createAppUserWithGeneratedPassword(request, {
      email,
      name,
      role,
    });

    return json({ user: createdUser, password }, { status: 201 });
  } catch (error) {
    return jsonError(error);
  }
}

export const GET = withApiRateLimit(getAdminUsers);
export const POST = withApiRateLimit(postAdminUsers);
