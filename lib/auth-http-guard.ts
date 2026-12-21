import { assertNotSuperAdminUser, isAdminDemotion } from "@/lib/auth-policy";
export const BETTER_AUTH_ADMIN_PATHS = {
  SET_ROLE: "/admin/set-role",
  UPDATE_USER: "/admin/update-user",
  BAN_USER: "/admin/ban-user",
  REMOVE_USER: "/admin/remove-user",
} as const;

/** Better Auth admin HTTP endpoints that must not set another user's password. */
export const BLOCKED_BETTER_AUTH_PASSWORD_PATHS = [
  "/admin/create-user",
  "/admin/set-user-password",
] as const;

export function isBetterAuthAdminSubpath(subpath: string): boolean {
  return subpath.startsWith("/admin");
}

export function isBlockedBetterAuthPasswordPath(subpath: string, method: string): boolean {
  if (method !== "POST") {
    return false;
  }
  return (BLOCKED_BETTER_AUTH_PASSWORD_PATHS as readonly string[]).includes(subpath);
}

/** Path segment after `/api/auth` for Better Auth admin endpoints. */
export function authSubpathAfterBase(pathname: string): string {
  const marker = "/api/auth";
  const idx = pathname.indexOf(marker);
  if (idx === -1) {
    return pathname;
  }
  const rest = pathname.slice(idx + marker.length);
  return rest.length > 0 ? rest : "/";
}

type AdminMutationBody = {
  userId?: string;
  role?: string | string[];
  data?: {
    role?: string | string[];
    banned?: boolean;
  };
};

export type AdminHttpMutation =
  | { kind: "ban" | "delete"; targetUserId: string }
  | { kind: "demote"; targetUserId: string }
  | null;

export function parseAdminHttpMutation(
  subpath: string,
  method: string,
  body: unknown,
): AdminHttpMutation {
  if (method !== "POST") {
    return null;
  }

  const payload = body as AdminMutationBody;
  const targetUserId = payload.userId;
  if (typeof targetUserId !== "string" || targetUserId.length === 0) {
    return null;
  }

  switch (subpath) {
    case BETTER_AUTH_ADMIN_PATHS.BAN_USER:
      return { kind: "ban", targetUserId };
    case BETTER_AUTH_ADMIN_PATHS.REMOVE_USER:
      return { kind: "delete", targetUserId };
    case BETTER_AUTH_ADMIN_PATHS.SET_ROLE:
      if (isAdminDemotion(payload.role)) {
        return { kind: "demote", targetUserId };
      }
      return null;
    case BETTER_AUTH_ADMIN_PATHS.UPDATE_USER: {
      const data = payload.data;
      if (!data || typeof data !== "object") {
        return null;
      }
      if (data.banned === true) {
        return { kind: "ban", targetUserId };
      }
      if (isAdminDemotion(data.role)) {
        return { kind: "demote", targetUserId };
      }
      return null;
    }
    default:
      return null;
  }
}

export function assertSuperAdminPolicy(
  superAdminUserId: string | null,
  mutation: AdminHttpMutation,
): void {
  if (!mutation) {
    return;
  }
  if (mutation.kind === "ban" || mutation.kind === "delete" || mutation.kind === "demote") {
    assertNotSuperAdminUser(superAdminUserId, mutation.targetUserId);
  }
}
