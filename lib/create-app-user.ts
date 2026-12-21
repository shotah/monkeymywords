import { auth } from "@/lib/auth";
import type { AppRole } from "@/lib/auth";
import { generatePassword } from "@/lib/auth-policy";
import { markMustChangePassword } from "@/lib/must-change-password";

type CreateAppUserInput = {
  email: string;
  name: string;
  role?: AppRole;
};

export async function createAppUserWithGeneratedPassword(
  request: Request,
  input: CreateAppUserInput,
): Promise<{ user: { id: string; email: string; name: string }; password: string }> {
  const password = generatePassword();
  const created = await auth.api.createUser({
    body: {
      email: input.email,
      password,
      name: input.name,
      ...(input.role ? { role: input.role } : {}),
    },
    headers: request.headers,
  });
  await markMustChangePassword(created.user.id);
  return { user: created.user, password };
}
