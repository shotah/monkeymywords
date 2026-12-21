"use client";

import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import { useLanguage } from "@/components/LanguageProvider";

export function SignOutButton() {
  const router = useRouter();
  const { t } = useLanguage();

  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center rounded-md border border-mmw-border bg-mmw-surface px-3 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
      onClick={async () => {
        await authClient.signOut();
        router.push("/");
        router.refresh();
      }}
    >
      {t("common.signOut")}
    </button>
  );
}
