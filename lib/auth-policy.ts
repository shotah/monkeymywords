import { HttpError } from "@/lib/http-error";
import { primaryRole } from "@/lib/roles";

export const MIN_PASSWORD_LENGTH = 8;

export const GENERATED_PASSWORD_LENGTH = 16;

const GENERATED_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

const GENERATED_PASSWORD_ALPHABET_LENGTH = GENERATED_PASSWORD_ALPHABET.length;
const GENERATED_PASSWORD_BYTE_LIMIT =
  Math.floor(256 / GENERATED_PASSWORD_ALPHABET_LENGTH) * GENERATED_PASSWORD_ALPHABET_LENGTH;

function randomGeneratedPasswordChar(): string {
  const bytes = new Uint8Array(1);
  while (true) {
    crypto.getRandomValues(bytes);
    const byte = bytes[0]!;
    if (byte < GENERATED_PASSWORD_BYTE_LIMIT) {
      return GENERATED_PASSWORD_ALPHABET[byte % GENERATED_PASSWORD_ALPHABET_LENGTH]!;
    }
  }
}

/** Server-generated initial password (letters + digits, no ambiguous chars). */
export function generatePassword(length: number = GENERATED_PASSWORD_LENGTH): string {
  if (length < MIN_PASSWORD_LENGTH) {
    throw new Error(`generated password length must be at least ${MIN_PASSWORD_LENGTH}`);
  }
  let out = "";
  for (let i = 0; i < length; i += 1) {
    out += randomGeneratedPasswordChar();
  }
  return out;
}

export const LAST_ADMIN_ERROR = "Cannot remove or ban the last active admin account";

export const SUPER_ADMIN_ERROR = "Cannot modify the seeded super admin account";

/** True when a role update removes the primary admin role. */
export function isAdminDemotion(role: string | string[] | null | undefined): boolean {
  if (role === undefined || role === null) {
    return false;
  }
  const raw = Array.isArray(role) ? role.join(",") : role;
  return primaryRole(raw) !== "admin";
}

export function assertNotSuperAdminUser(
  superAdminUserId: string | null,
  targetUserId: string,
): void {
  if (superAdminUserId && superAdminUserId === targetUserId) {
    throw new HttpError(SUPER_ADMIN_ERROR, 400);
  }
}

export function requirePasswordMinLength(password: string): void {
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(`password must be at least ${MIN_PASSWORD_LENGTH} characters`, 400);
  }
}

type BanFields = {
  banned?: boolean | null;
  banExpires?: Date | string | null;
};

/** Mirrors Better Auth admin ban checks for existing sessions. */
export function isUserBanned(user: BanFields): boolean {
  if (!user.banned) return false;
  if (user.banExpires) {
    const expires = user.banExpires instanceof Date ? user.banExpires : new Date(user.banExpires);
    if (expires.getTime() < Date.now()) return false;
  }
  return true;
}

export type UserBanRow = BanFields & {
  role: string | null;
};

export function isUnbannedAdmin(row: UserBanRow): boolean {
  return primaryRole(row.role) === "admin" && !isUserBanned(row);
}

/** Whether seed should rewrite role, ban, and password (recovery), not routine reseed. */
export function shouldRecoverSeededAdmin(user: UserBanRow, hasCredentialAccount: boolean): boolean {
  if (!hasCredentialAccount) {
    return true;
  }
  return !isUnbannedAdmin(user);
}

export function assertLastUnbannedAdminRemains(
  unbannedAdminCount: number,
  targetIsUnbannedAdmin: boolean,
): void {
  if (targetIsUnbannedAdmin && unbannedAdminCount <= 1) {
    throw new HttpError(LAST_ADMIN_ERROR, 400);
  }
}
