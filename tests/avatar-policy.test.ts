import { describe, expect, it } from "vitest";
import { HttpError } from "@/lib/http-error";
import {
  assertContentLengthWithinAvatarLimit,
  AVATAR_MAX_BYTES,
  AVATAR_MULTIPART_OVERHEAD_BYTES,
  avatarObjectKey,
  maxAvatarUploadContentLength,
  sniffAvatarImageType,
  validateAvatarImageBytes,
} from "@/lib/avatar-policy";

const JPEG_PREFIX = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const PNG_PREFIX = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00]);
const WEBP_PREFIX = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
]);
const GIF_PREFIX = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);
const SVG_BYTES = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

describe("assertContentLengthWithinAvatarLimit", () => {
  it("requires Content-Length", () => {
    expect(() => assertContentLengthWithinAvatarLimit(null)).toThrow(HttpError);
    try {
      assertContentLengthWithinAvatarLimit(null);
    } catch (error) {
      expect(error).toMatchObject({ status: 411, message: "Content-Length required" });
    }
  });

  it("caps raw bodies at AVATAR_MAX_BYTES", () => {
    expect(() => assertContentLengthWithinAvatarLimit(String(AVATAR_MAX_BYTES + 1))).toThrow(
      HttpError,
    );
    expect(() => assertContentLengthWithinAvatarLimit(String(AVATAR_MAX_BYTES))).not.toThrow();
  });

  it("allows multipart Content-Length up to file max plus overhead", () => {
    const multipartMax = maxAvatarUploadContentLength(true);
    expect(multipartMax).toBe(AVATAR_MAX_BYTES + AVATAR_MULTIPART_OVERHEAD_BYTES);
    expect(() =>
      assertContentLengthWithinAvatarLimit(String(AVATAR_MAX_BYTES + 1), { multipart: true }),
    ).not.toThrow();
    expect(() =>
      assertContentLengthWithinAvatarLimit(String(multipartMax), { multipart: true }),
    ).not.toThrow();
    expect(() =>
      assertContentLengthWithinAvatarLimit(String(multipartMax + 1), { multipart: true }),
    ).toThrow(HttpError);
  });
});

describe("avatarObjectKey", () => {
  it("uses avatars/{userId}", () => {
    expect(avatarObjectKey("user-abc")).toBe("avatars/user-abc");
  });
});

describe("sniffAvatarImageType", () => {
  it("accepts JPEG, PNG, and WebP magic bytes", () => {
    expect(sniffAvatarImageType(JPEG_PREFIX)).toBe("image/jpeg");
    expect(sniffAvatarImageType(PNG_PREFIX)).toBe("image/png");
    expect(sniffAvatarImageType(WEBP_PREFIX)).toBe("image/webp");
  });

  it("rejects GIF, SVG, and random bytes", () => {
    expect(sniffAvatarImageType(GIF_PREFIX)).toBeNull();
    expect(sniffAvatarImageType(SVG_BYTES)).toBeNull();
    expect(sniffAvatarImageType(new Uint8Array([0x00, 0x01, 0x02]))).toBeNull();
  });
});

describe("validateAvatarImageBytes", () => {
  it("rejects empty files", () => {
    expect(validateAvatarImageBytes(new Uint8Array(0))).toEqual({
      ok: false,
      error: "Avatar file is empty",
    });
  });

  it("rejects oversize payloads", () => {
    const huge = new Uint8Array(AVATAR_MAX_BYTES + 1);
    huge.set(JPEG_PREFIX);
    expect(validateAvatarImageBytes(huge)).toEqual({
      ok: false,
      error: "Avatar file too large",
    });
  });

  it("accepts valid JPEG bytes", () => {
    const result = validateAvatarImageBytes(JPEG_PREFIX);
    expect(result).toEqual({ ok: true, contentType: "image/jpeg" });
  });
});
