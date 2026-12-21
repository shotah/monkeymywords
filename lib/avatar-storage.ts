import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { avatarImagePath, avatarObjectKey } from "@/lib/avatar-policy";
import { getDb } from "@/lib/db";
import { user } from "@/lib/db/schema";

export async function getAvatarObject(userId: string) {
  return env.AVATARS.get(avatarObjectKey(userId));
}

export async function putAvatarObject(
  userId: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<string> {
  const key = avatarObjectKey(userId);
  await env.AVATARS.put(key, bytes, {
    httpMetadata: { contentType },
  });

  const image = avatarImagePath(userId);
  const updatedAt = new Date().toISOString();
  await getDb().update(user).set({ image, updatedAt }).where(eq(user.id, userId));

  return image;
}

/** Removes the R2 object only (does not clear `user.image`). */
export async function deleteAvatarObject(userId: string): Promise<void> {
  await env.AVATARS.delete(avatarObjectKey(userId));
}

export async function clearUserAvatar(userId: string): Promise<void> {
  await deleteAvatarObject(userId);
  const updatedAt = new Date().toISOString();
  await getDb().update(user).set({ image: null, updatedAt }).where(eq(user.id, userId));
}
