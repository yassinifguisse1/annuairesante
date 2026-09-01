"use client";

import { LayoutGrid, LayoutList } from "lucide-react";
import { useTranslations } from "next-intl";

import { useDirectoryView } from "@/components/directory/use-directory-view";
import type { DirectoryViewMode } from "@/domain/directory-view";
import { cn } from "@/lib/utils";

export type DirectoryViewToggleProps = {
  value?: DirectoryViewMode;
  onChange?: (mode: DirectoryViewMode) => void;
};

const OPTIONS = [
  { mode: "list", icon: LayoutList, labelKey: "list", actionKey: "showList" },
  { mode: "grid", icon: LayoutGrid, labelKey: "grid", actionKey: "showGrid" },
] as const;

export function DirectoryViewToggle({
  value,
  onChange,
}: DirectoryViewToggleProps) {
  const t = useTranslations("directoryView");
  const [storedView, setStoredView] = useDirectoryView();
  const view = value ?? storedView;
  const handleChange = onChange ?? setStoredView;

  return (
    <div
      aria-label={t("groupLabel")}
      className="inline-flex shrink-0 rounded-xl border border-[#142d3214] bg-[#f4f8f7] p-0.5"
      role="group"
    >
      {OPTIONS.map(({ mode, icon: Icon, labelKey, actionKey }) => {
        const pressed = view === mode;

        return (
          <button
            aria-label={t(actionKey)}
            aria-pressed={pressed}
            className={cn(
              "inline-flex min-h-10 min-w-10 touch-manipulation items-center justify-center gap-1.5 rounded-[0.7rem] px-2.5 text-xs font-bold transition-[background-color,color,box-shadow] duration-150 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] motion-reduce:transition-none",
              pressed
                ? "bg-white text-[#09645f] shadow-[0_1px_0_rgba(20,45,50,0.06)]"
                : "text-[#567176] hover:text-[#142d32]",
            )}
            key={mode}
            title={t(actionKey)}
            type="button"
            onClick={() => handleChange(mode)}
          >
            <Icon aria-hidden="true" size={16} strokeWidth={2} />
            <span className="hidden min-[720px]:inline">{t(labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}
