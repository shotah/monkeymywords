"use client";

import { useState, type SubmitEvent } from "react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";
import { dashboardPathForRole } from "@/lib/paths";
import type { AppRole } from "@/lib/roles";

export function ChangePasswordForm({ forced = false, role }: { forced?: boolean; role?: AppRole }) {
  const router = useRouter();
  const { t } = useLanguage();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (newPassword !== confirmPassword) {
      setError(t("account.passwordMismatch"));
      return;
    }

    setSubmitting(true);
    const res = await fetchJson("/api/account/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    });
    setSubmitting(false);

    if (res.error) {
      setError(res.error);
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    if (forced && role) {
      router.push(dashboardPathForRole(role));
      router.refresh();
      return;
    }
    setMessage(t("account.passwordChanged"));
  }

  return (
    <section className="rounded-lg border border-mmw-border bg-mmw-surface p-4 sm:p-5">
      {forced ? null : (
        <h2 className="mb-4 text-lg font-semibold">{t("account.changePasswordHeading")}</h2>
      )}
      {message ? (
        <p className="mb-3 rounded-md border border-green-200 bg-green-50 px-3 py-2 text-sm text-green-900 dark:border-green-900 dark:bg-green-950 dark:text-green-100">
          {message}
        </p>
      ) : null}
      {error ? (
        <p className="mb-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {error}
        </p>
      ) : null}
      <form className="grid max-w-md gap-3" onSubmit={(e) => void onSubmit(e)}>
        <label className="text-sm font-medium">
          {t("account.currentPassword")}
          <input
            autoComplete="current-password"
            className="mt-1 w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            onChange={(e) => setCurrentPassword(e.target.value)}
            required
            type="password"
            value={currentPassword}
          />
        </label>
        <label className="text-sm font-medium">
          {t("account.newPassword")}
          <input
            autoComplete="new-password"
            className="mt-1 w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            minLength={8}
            onChange={(e) => setNewPassword(e.target.value)}
            required
            type="password"
            value={newPassword}
          />
        </label>
        <label className="text-sm font-medium">
          {t("account.confirmNewPassword")}
          <input
            autoComplete="new-password"
            className="mt-1 w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
            minLength={8}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
            type="password"
            value={confirmPassword}
          />
        </label>
        <button
          className="min-h-11 w-full rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover disabled:opacity-60 sm:w-auto"
          disabled={submitting}
          type="submit"
        >
          {submitting ? t("account.changingPassword") : t("account.changePasswordSubmit")}
        </button>
      </form>
    </section>
  );
}
