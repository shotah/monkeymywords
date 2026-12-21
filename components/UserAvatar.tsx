"use client";

import { useCallback, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";

export type AvatarUser = {
  id: string;
  name: string;
  image: string | null;
};

function initialFromName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return "?";
  for (const { segment } of new Intl.Segmenter().segment(trimmed)) {
    return segment;
  }
  return "?";
}

export function UserAvatar({
  user,
  canUpload = false,
  onChanged,
  size = "md",
}: {
  user: AvatarUser;
  canUpload?: boolean;
  onChanged?: (image: string | null) => void;
  size?: "sm" | "md";
}) {
  const { t } = useLanguage();
  const router = useRouter();
  const inputId = useId();
  const [imgBrokenUrl, setImgBrokenUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sizeClass = size === "sm" ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm";
  const sizePx = size === "sm" ? 28 : 36;
  const showPhoto = Boolean(user.image) && imgBrokenUrl !== user.image;
  const alt = `${t("common.avatarAlt")} ${user.name}`;

  const onUploadSuccess = useCallback(
    (next: string | null) => {
      setImgBrokenUrl(null);
      setError(null);
      onChanged?.(next);
      router.refresh();
    },
    [onChanged, router],
  );

  async function onPickFile(file: File | undefined) {
    if (!file || !canUpload) return;
    setError(null);
    setBusy(true);
    const form = new FormData();
    form.set("file", file);
    const res = await fetchJson<{ image: string }>(`/api/avatars/${user.id}`, {
      method: "PUT",
      body: form,
    });
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    if (!res.data?.image) {
      setError(t("common.errorGeneric"));
      return;
    }
    onUploadSuccess(res.data.image);
  }

  async function onRemove() {
    if (!canUpload || !user.image) return;
    setError(null);
    setBusy(true);
    const res = await fetchJson<{ image: null }>(`/api/avatars/${user.id}`, {
      method: "DELETE",
    });
    setBusy(false);
    if (res.error) {
      setError(res.error);
      return;
    }
    onUploadSuccess(null);
  }

  const circle = showPhoto ? (
    <img
      alt={alt}
      className={`${sizeClass} shrink-0 rounded-full object-cover`}
      height={sizePx}
      onError={() => setImgBrokenUrl(user.image)}
      src={user.image ?? undefined}
      width={sizePx}
    />
  ) : (
    <span
      className={`${sizeClass} flex shrink-0 items-center justify-center rounded-full bg-mmw-hover font-semibold text-mmw-fg`}
    >
      <span aria-hidden="true">{initialFromName(user.name)}</span>
      <span className="sr-only">{alt}</span>
    </span>
  );

  if (!canUpload) {
    return circle;
  }

  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
      {circle}
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
        <label
          className="inline-block cursor-pointer py-1 text-xs font-medium text-mmw-accent-text hover:underline disabled:opacity-50"
          htmlFor={inputId}
        >
          {busy ? t("common.loading") : t("common.uploadPhoto")}
        </label>
        <input
          accept="image/jpeg,image/png,image/webp"
          aria-label={t("common.uploadPhoto")}
          className="sr-only"
          disabled={busy}
          id={inputId}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            void onPickFile(file);
          }}
          type="file"
        />
        {showPhoto ? (
          <button
            className="inline-block py-1 text-xs font-medium text-mmw-muted hover:text-red-700 hover:underline disabled:opacity-50 dark:hover:text-red-400"
            disabled={busy}
            onClick={() => void onRemove()}
            type="button"
          >
            {t("common.removePhoto")}
          </button>
        ) : null}
        {error ? (
          <p className="w-full text-xs text-red-700 dark:text-red-400" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
