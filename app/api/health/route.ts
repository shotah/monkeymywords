import { json } from "@/lib/http";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getHealth() {
  return json({ ok: true, service: "monkeymywords" });
}

export const GET = withApiRateLimit(getHealth);
