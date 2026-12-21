import { cookies } from "next/headers";
import { resolveTheme, THEME_COOKIE, type AppTheme } from "@/lib/theme";

export async function getServerTheme(): Promise<AppTheme> {
  const jar = await cookies();
  return resolveTheme(jar.get(THEME_COOKIE)?.value);
}
