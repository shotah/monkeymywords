export type AppRole = "admin" | "teacher" | "student";

export function primaryRole(role: string | null | undefined): AppRole | null {
  if (!role) return null;
  const first = role.split(",")[0]?.trim();
  if (first === "admin" || first === "teacher" || first === "student") {
    return first;
  }
  return null;
}

export function normalizeKeyword(keyword: string): string {
  return keyword.trim().toLowerCase().replace(/\s+/g, " ");
}
