import { HttpError } from "@/lib/http-error";

export const AVATAR_MAX_BYTES = 1 * 1024 * 1024;

/** Extra bytes allowed on the request Content-Length for multipart boundaries/headers. */
export const AVATAR_MULTIPART_OVERHEAD_BYTES = 64 * 1024;

const ALLOWED_CONTENT_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function avatarObjectKey(userId: string): string {
  return `avatars/${userId}`;
}

export function avatarImagePath(userId: string, version: number = Date.now()): string {
  return `/api/avatars/${userId}?v=${version}`;
}

export type SniffedImageType = "image/jpeg" | "image/png" | "image/webp";

function bytesMatch(bytes: Uint8Array, prefix: number[], offset = 0): boolean {
  if (bytes.length < offset + prefix.length) {
    return false;
  }
  for (let i = 0; i < prefix.length; i += 1) {
    if (bytes[offset + i] !== prefix[i]) {
      return false;
    }
  }
  return true;
}

/** Magic-byte sniffing; does not trust Content-Type. */
export function sniffAvatarImageType(bytes: Uint8Array): SniffedImageType | null {
  if (bytes.length === 0) {
    return null;
  }

  if (bytesMatch(bytes, [0xff, 0xd8, 0xff])) {
    return "image/jpeg";
  }

  if (bytesMatch(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }

  if (
    bytes.length >= 12 &&
    bytesMatch(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    bytesMatch(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }

  if (bytesMatch(bytes, [0x47, 0x49, 0x46, 0x38])) {
    return null;
  }

  const head = new TextDecoder("utf-8", { fatal: false }).decode(
    bytes.subarray(0, Math.min(bytes.length, 256)),
  );
  const trimmed = head.trimStart();
  if (trimmed.startsWith("<")) {
    return null;
  }

  return null;
}

export type AvatarValidationResult =
  | { ok: true; contentType: SniffedImageType }
  | { ok: false; error: string };

export function validateAvatarImageBytes(bytes: Uint8Array): AvatarValidationResult {
  if (bytes.length === 0) {
    return { ok: false, error: "Avatar file is empty" };
  }
  if (bytes.length > AVATAR_MAX_BYTES) {
    return { ok: false, error: "Avatar file too large" };
  }

  const contentType = sniffAvatarImageType(bytes);
  if (!contentType || !ALLOWED_CONTENT_TYPES.has(contentType)) {
    return { ok: false, error: "Avatar must be a JPEG, PNG, or WebP image" };
  }

  return { ok: true, contentType };
}

export function maxAvatarUploadContentLength(multipart: boolean): number {
  return multipart ? AVATAR_MAX_BYTES + AVATAR_MULTIPART_OVERHEAD_BYTES : AVATAR_MAX_BYTES;
}

export function assertContentLengthWithinAvatarLimit(
  contentLengthHeader: string | null,
  options?: { multipart?: boolean },
): void {
  if (contentLengthHeader === null) {
    throw new HttpError("Content-Length required", 411);
  }

  const multipart = options?.multipart === true;
  const maxBytes = maxAvatarUploadContentLength(multipart);
  const len = Number(contentLengthHeader);
  if (!Number.isFinite(len) || len < 0 || len > maxBytes) {
    throw new HttpError("Avatar file too large", 400);
  }
}

async function readStreamUpToMax(
  stream: ReadableStream<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array> {
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }
      total += value.byteLength;
      if (total > maxBytes) {
        throw new HttpError("Avatar file too large", 400);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  if (chunks.length === 1) {
    return chunks[0]!;
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/** Multipart field `file` or raw image body; capped at {@link AVATAR_MAX_BYTES}. */
export async function readAvatarUploadBytes(request: Request): Promise<Uint8Array> {
  const contentType = request.headers.get("Content-Type") ?? "";
  const multipart = contentType.includes("multipart/form-data");
  assertContentLengthWithinAvatarLimit(request.headers.get("Content-Length"), { multipart });

  if (multipart) {
    const form = await request.formData();
    const field = form.get("file");
    if (field === null || typeof field === "string") {
      throw new HttpError("file is required", 400);
    }
    if (field.size === 0) {
      throw new HttpError("Avatar file is empty", 400);
    }
    if (field.size > AVATAR_MAX_BYTES) {
      throw new HttpError("Avatar file too large", 400);
    }
    return new Uint8Array(await field.arrayBuffer());
  }

  if (request.body === null) {
    return new Uint8Array(0);
  }

  return readStreamUpToMax(request.body, AVATAR_MAX_BYTES);
}
