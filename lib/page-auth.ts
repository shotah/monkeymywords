import { redirect } from "next/navigation";
import { getServerSession } from "@/lib/session-server";
import { ACCOUNT_CHANGE_PASSWORD_PATH, dashboardPathForRole } from "@/lib/paths";
import type { AppRole } from "@/lib/roles";

function redirectForSignedInSession(
  session: NonNullable<Awaited<ReturnType<typeof getServerSession>>>,
) {
  if (session.mustChangePassword) {
    redirect(ACCOUNT_CHANGE_PASSWORD_PATH);
  }
  redirect(dashboardPathForRole(session.role));
}

export async function requirePageSession() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (session.mustChangePassword) redirect(ACCOUNT_CHANGE_PASSWORD_PATH);
  return session;
}

export async function requirePageRole(...roles: AppRole[]) {
  const session = await requirePageSession();
  if (!roles.includes(session.role)) {
    redirect(dashboardPathForRole(session.role));
  }
  return session;
}

/** Signed-in users who must change password; others redirect away. */
export async function requirePageMustChangePassword() {
  const session = await getServerSession();
  if (!session) redirect("/login");
  if (!session.mustChangePassword) {
    redirect(dashboardPathForRole(session.role));
  }
  return session;
}

/** Send signed-in users to their role dashboard. */
export async function redirectIfSignedIn() {
  const session = await getServerSession();
  if (session) redirectForSignedInSession(session);
}

/** Signed-in users who must change password cannot stay on this page. */
export async function redirectIfMustChangePassword() {
  const session = await getServerSession();
  if (session?.mustChangePassword) {
    redirect(ACCOUNT_CHANGE_PASSWORD_PATH);
  }
}
