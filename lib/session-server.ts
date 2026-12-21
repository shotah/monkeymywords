import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { userMustChangePassword } from "@/lib/must-change-password";
import { primaryRole, type AppRole } from "@/lib/roles";

export type ServerSession = {
  userId: string;
  email: string;
  name: string;
  role: AppRole;
  image: string | null;
  mustChangePassword: boolean;
};

/** For React Server Components and server actions. */
export async function getServerSession(): Promise<ServerSession | null> {
  const session = await auth.api.getSession({
    headers: await headers(),
  });
  if (!session?.user) return null;
  const role = primaryRole(session.user.role as string | undefined);
  if (!role) return null;
  const mustChangePassword = await userMustChangePassword(session.user.id);
  const image =
    typeof session.user.image === "string" && session.user.image.length > 0
      ? session.user.image
      : null;
  return {
    userId: session.user.id,
    email: session.user.email,
    name: session.user.name,
    role,
    image,
    mustChangePassword,
  };
}
