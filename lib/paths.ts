import type { AppRole } from "@/lib/roles";

export const ACCOUNT_CHANGE_PASSWORD_PATH = "/account/change-password";

export function dashboardPathForRole(role: AppRole): string {
  switch (role) {
    case "admin":
      return "/admin";
    case "teacher":
      return "/teacher";
    case "student":
      return "/student";
  }
}
