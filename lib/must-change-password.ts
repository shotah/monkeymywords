import { env } from "cloudflare:workers";
import {
  assertPasswordChangeComplete,
  isApiExemptFromMustChangePassword,
  PASSWORD_CHANGE_REQUIRED_ERROR,
} from "@/lib/must-change-password-policy";

export {
  assertPasswordChangeComplete,
  isApiExemptFromMustChangePassword,
  PASSWORD_CHANGE_REQUIRED_ERROR,
};

export async function markMustChangePassword(userId: string): Promise<void> {
  await env.DB.prepare(
    `INSERT INTO user_must_change_password (user_id) VALUES (?)
     ON CONFLICT(user_id) DO NOTHING`,
  )
    .bind(userId)
    .run();
}

export async function clearMustChangePassword(userId: string): Promise<void> {
  await env.DB.prepare(`DELETE FROM user_must_change_password WHERE user_id = ?`)
    .bind(userId)
    .run();
}

export async function userMustChangePassword(userId: string): Promise<boolean> {
  const row = await env.DB.prepare(
    `SELECT 1 AS ok FROM user_must_change_password WHERE user_id = ? LIMIT 1`,
  )
    .bind(userId)
    .first<{ ok: number }>();
  return row !== null;
}
