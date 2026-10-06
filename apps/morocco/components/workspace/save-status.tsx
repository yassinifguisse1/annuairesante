"use client";

import { LoaderCircle } from "lucide-react";
import { useTranslations } from "next-intl";

export type SaveState = "idle" | "saving" | "saved" | "error";

export function SaveStatus({ state }: { state: SaveState }) {
  const t = useTranslations("provider");
  if (state === "idle") return null;

  return (
    <p
      aria-live="polite"
      className={
        state === "error"
          ? "text-sm font-semibold text-[#9b2c2c]"
          : "text-sm font-semibold text-[#087f78]"
      }
      role={state === "error" ? "alert" : "status"}
    >
      {state === "saving" ? (
        <span className="inline-flex items-center gap-2">
          <LoaderCircle
            aria-hidden="true"
            className="animate-spin"
            size={14}
            strokeWidth={2}
          />
          {t("saving")}
        </span>
      ) : null}
      {state === "saved" ? t("saved") : null}
      {state === "error" ? t("saveError") : null}
    </p>
  );
}
