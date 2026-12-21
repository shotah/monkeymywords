import { LOCALE_COOKIE, parseLocale } from "@/lib/locale";
import { withApiRateLimit } from "@/lib/rate-limit";

type Body = { locale?: string };

async function postLocale(request: Request) {
  const body = (await request.json()) as Body;
  const locale = parseLocale(body.locale);
  if (!locale) {
    return Response.json({ error: "locale must be zh or en" }, { status: 400 });
  }

  return Response.json(
    { locale },
    {
      headers: {
        "Set-Cookie": `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=31536000; SameSite=Lax`,
      },
    },
  );
}

export const POST = withApiRateLimit(postLocale);
