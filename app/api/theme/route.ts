import { parseTheme, THEME_COOKIE } from "@/lib/theme";
import { withApiRateLimit } from "@/lib/rate-limit";

type Body = { theme?: string };

async function postTheme(request: Request) {
  const body = (await request.json()) as Body;
  const theme = parseTheme(body.theme);
  if (!theme) {
    return Response.json({ error: "theme must be a known theme id" }, { status: 400 });
  }

  return Response.json(
    { theme },
    {
      headers: {
        "Set-Cookie": `${THEME_COOKIE}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`,
      },
    },
  );
}

export const POST = withApiRateLimit(postTheme);
