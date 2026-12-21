"use client";

import { useLanguage } from "@/components/LanguageProvider";
import type { PracticeDirection } from "@/lib/games";

export function PracticeDirectionToggle({
  direction,
  onChange,
}: {
  direction: PracticeDirection;
  onChange: (direction: PracticeDirection) => void;
}) {
  const { t } = useLanguage();
  const options: { id: PracticeDirection; labelKey: "apps.zhToEn" | "apps.enToZh" }[] = [
    { id: "zh-to-en", labelKey: "apps.zhToEn" },
    { id: "en-to-zh", labelKey: "apps.enToZh" },
  ];

  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{t("apps.directionLabel")}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const selected = direction === option.id;
          return (
            <button
              aria-pressed={selected}
              className={
                selected
                  ? "min-h-11 rounded-md bg-mmw-accent px-4 py-2 text-sm font-medium text-mmw-accent-fg hover:bg-mmw-accent-hover"
                  : "min-h-11 rounded-md border border-mmw-border bg-mmw-surface px-4 py-2 text-sm font-medium text-mmw-fg hover:bg-mmw-hover"
              }
              key={option.id}
              onClick={() => onChange(option.id)}
              type="button"
            >
              {t(option.labelKey)}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
