"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { fetchJson } from "@/lib/fetch-json";
import { ACCOUNT_CHANGE_PASSWORD_PATH } from "@/lib/paths";

function isChangePasswordPath(pathname: string): boolean {
  return (
    pathname === ACCOUNT_CHANGE_PASSWORD_PATH || pathname === `${ACCOUNT_CHANGE_PASSWORD_PATH}/`
  );
}

export function MustChangePasswordLock({ mustChangePassword }: { mustChangePassword: boolean }) {
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!mustChangePassword) return;
    if (pathname !== null && isChangePasswordPath(pathname)) return;

    let cancelled = false;
    void (async () => {
      const me = await fetchJson<{ mustChangePassword: boolean }>("/api/account/me");
      if (cancelled) return;
      if (me.status === 401) return;
      if (me.data?.mustChangePassword === false) return;
      router.replace(ACCOUNT_CHANGE_PASSWORD_PATH);
    })();

    return () => {
      cancelled = true;
    };
  }, [mustChangePassword, pathname, router]);

  return null;
}
