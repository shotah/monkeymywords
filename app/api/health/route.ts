import { json } from "@/lib/http";
import { getDb } from "@/lib/db";
import { superAdmin } from "@/lib/db/schema";
import { withApiRateLimit } from "@/lib/rate-limit";

async function getHealth() {
  try {
    await getDb().select({ id: superAdmin.id }).from(superAdmin).limit(1);
    return json({ ok: true, service: "monkeymywords", db: true });
  } catch {
    return json({ ok: false, service: "monkeymywords" }, { status: 503 });
  }
}

export const GET = withApiRateLimit(getHealth);
