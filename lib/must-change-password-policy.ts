import { HttpError } from "@/lib/http-error";

export const PASSWORD_CHANGE_REQUIRED_ERROR = "Password change required";

export function assertPasswordChangeComplete(mustChange: boolean): void {
  if (mustChange) {
    throw new HttpError(PASSWORD_CHANGE_REQUIRED_ERROR, 403);
  }
}

const MUST_CHANGE_EXEMPT_API_PREFIXES = [
  "/api/account/change-password",
  "/api/account/me",
  "/api/health",
  "/api/locale",
  "/api/theme",
] as const;

/** Better Auth paths that must work before the user has changed a generated password. */
const MUST_CHANGE_EXEMPT_AUTH_SUBPATHS = ["/sign-in/email", "/sign-out", "/get-session"] as const;

const AUTH_API_PREFIX = "/api/auth";

export function authSubpathFromApiPath(pathname: string): string | null {
  if (!pathname.startsWith(AUTH_API_PREFIX)) {
    return null;
  }
  const rest = pathname.slice(AUTH_API_PREFIX.length);
  return rest.length > 0 ? rest : "/";
}

export function isApiExemptFromMustChangePassword(pathname: string): boolean {
  if (
    MUST_CHANGE_EXEMPT_API_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )
  ) {
    return true;
  }

  const authSubpath = authSubpathFromApiPath(pathname);
  if (authSubpath === null) {
    return false;
  }

  if (authSubpath.startsWith("/admin")) {
    return false;
  }

  return MUST_CHANGE_EXEMPT_AUTH_SUBPATHS.some(
    (subpath) => authSubpath === subpath || authSubpath.startsWith(`${subpath}/`),
  );
}
