"use client";

import { useId, useState, type SubmitEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/components/LanguageProvider";
import { fetchJson } from "@/lib/fetch-json";
import { dashboardPathForRole } from "@/lib/paths";
import { ACCOUNT_CHANGE_PASSWORD_PATH } from "@/lib/paths";
import { primaryRole } from "@/lib/roles";

export function LoginForm() {
  const router = useRouter();
  const { t } = useLanguage();
  const emailId = useId();
  const passwordId = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function onSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const result = await authClient.signIn.email({
        email: email.trim(),
        password,
      });
      if (result.error) {
        setError(t("login.invalidCredentials"));
        return;
      }
      const me = await fetchJson<{ role: string; mustChangePassword: boolean }>("/api/account/me");
      if (me.data?.mustChangePassword) {
        router.push(ACCOUNT_CHANGE_PASSWORD_PATH);
      } else {
        const role = primaryRole(me.data?.role);
        router.push(role ? dashboardPathForRole(role) : "/");
      }
      router.refresh();
    } catch {
      setError(t("common.errorGeneric"));
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="mx-auto max-w-md space-y-4" onSubmit={(e) => void onSubmit(e)}>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={emailId}>
          {t("common.email")}
        </label>
        <input
          autoComplete="email"
          className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
          id={emailId}
          name="email"
          onChange={(e) => setEmail(e.target.value)}
          required
          type="email"
          value={email}
        />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor={passwordId}>
          {t("common.password")}
        </label>
        <input
          autoComplete="current-password"
          className="w-full min-w-0 max-w-full rounded-md border border-mmw-border bg-mmw-input px-3 py-2 text-sm text-mmw-fg"
          id={passwordId}
          name="password"
          onChange={(e) => setPassword(e.target.value)}
          required
          type="password"
          value={password}
        />
      </div>
      {error ? (
        <p className="text-sm text-mmw-danger" role="alert">
          {error}
        </p>
      ) : null}
      <button
        className="min-h-11 w-full rounded-md bg-mmw-accent px-4 py-2 text-sm font-semibold text-mmw-accent-fg hover:bg-mmw-accent-hover disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? t("login.signingIn") : t("login.submit")}
      </button>
      <p className="text-center text-sm text-mmw-muted">
        <Link className="underline hover:text-mmw-fg" href="/">
          {t("login.backHome")}
        </Link>
      </p>
    </form>
  );
}
