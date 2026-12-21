import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { userMustChangePassword as userMustChangePasswordTable } from "@/lib/db/schema";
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
  await getDb()
    .insert(userMustChangePasswordTable)
    .values({ user_id: userId })
    .onConflictDoNothing();
}

export async function clearMustChangePassword(userId: string): Promise<void> {
  await getDb()
    .delete(userMustChangePasswordTable)
    .where(eq(userMustChangePasswordTable.user_id, userId));
}

export async function userMustChangePassword(userId: string): Promise<boolean> {
  const row = await getDb()
    .select({ user_id: userMustChangePasswordTable.user_id })
    .from(userMustChangePasswordTable)
    .where(eq(userMustChangePasswordTable.user_id, userId))
    .get();
  return row !== undefined;
}
