"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useTheme } from "@/components/ThemeProvider";
import { useLanguage } from "@/components/LanguageProvider";
import { getThemeDefinition, THEMES, type AppTheme } from "@/lib/themes";

const triggerClass =
  "flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-mmw-border bg-mmw-surface hover:bg-mmw-hover";

function ThemeSplitCircle({
  background,
  accent,
  sizeClass = "h-6 w-6",
}: {
  background: string;
  accent: string;
  sizeClass?: string;
}) {
  return (
    <span
      aria-hidden
      className={`inline-block shrink-0 rounded-full border border-mmw-border ${sizeClass}`}
      style={{
        background: `linear-gradient(to right, ${background} 50%, ${accent} 50%)`,
      }}
    />
  );
}

function ThemeOption({
  themeId,
  selected,
  onSelect,
}: {
  themeId: AppTheme;
  selected: boolean;
  onSelect: (id: AppTheme) => void;
}) {
  const { t } = useLanguage();
  const def = getThemeDefinition(themeId);
  const label = t(def.nameKey);

  return (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      aria-label={label}
      title={label}
      className={`inline-flex min-h-11 min-w-11 items-center justify-center rounded-md p-1.5 hover:bg-mmw-hover ${
        selected ? "ring-2 ring-mmw-accent ring-offset-2 ring-offset-mmw-bg" : ""
      }`}
      onClick={() => onSelect(themeId)}
    >
      <ThemeSplitCircle background={def.background} accent={def.accent} />
    </button>
  );
}

export function ThemePicker() {
  const { theme, setTheme } = useTheme();
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();
  const current = getThemeDefinition(theme);
  const currentLabel = t(current.nameKey);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        className={triggerClass}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-controls={open ? listId : undefined}
        aria-label={`${t("common.themePickerLabel")}: ${currentLabel}`}
        onClick={() => setOpen((value) => !value)}
      >
        <ThemeSplitCircle background={current.background} accent={current.accent} />
      </button>
      {open ? (
        <div
          id={listId}
          className="absolute right-0 top-full z-50 mt-2 flex max-w-[min(100vw-2rem,20rem)] flex-wrap gap-1 rounded-lg border border-mmw-border bg-mmw-surface p-2 shadow-lg"
          role="menu"
          aria-label={t("common.themePickerLabel")}
        >
          {THEMES.map((entry) => (
            <ThemeOption
              key={entry.id}
              onSelect={(id) => {
                void setTheme(id);
                setOpen(false);
              }}
              selected={entry.id === theme}
              themeId={entry.id}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}
