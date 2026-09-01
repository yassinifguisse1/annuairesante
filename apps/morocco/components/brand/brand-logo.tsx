import { HeartPulse } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";

export type BrandLogoTone = "default" | "on-dark";

export type BrandLogoProps = {
  tone?: BrandLogoTone;
};

export async function BrandLogo({ tone = "default" }: BrandLogoProps) {
  const t = await getTranslations("common");
  const onDark = tone === "on-dark";

  return (
    <Link
      className={
        onDark
          ? "inline-flex min-h-11 items-center gap-2.5 text-[#f4f7f6] no-underline outline-offset-4 focus-visible:outline-3 focus-visible:outline-[#7ecfc8]"
          : "inline-flex min-h-11 items-center gap-2.5 text-[#142d32] no-underline outline-offset-4 focus-visible:outline-3 focus-visible:outline-[#087f7875]"
      }
      href="/"
      aria-label={t("brandHome")}
    >
      <span
        className={
          onDark
            ? "grid size-[38px] -rotate-3 place-items-center rounded-[0.85rem_0.85rem_0.85rem_0.3rem] border border-[#7ecfc855] bg-[#1a3d42] text-[#7ecfc8] min-[641px]:size-[2.45rem]"
            : "grid size-[38px] -rotate-3 place-items-center rounded-[0.85rem_0.85rem_0.85rem_0.3rem] border border-[#087f7838] bg-[#eefaf7] text-[#087f78] min-[641px]:size-[2.45rem]"
        }
        aria-hidden="true"
      >
        <HeartPulse className="rotate-3" size={22} strokeWidth={1.8} />
      </span>
      <span className="whitespace-nowrap font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.03rem] font-[590] tracking-[-0.035em] max-[376px]:text-[0.93rem] min-[641px]:text-[clamp(1.06rem,1.35vw,1.25rem)]">
        Annuaire{" "}
        <strong
          className={
            onDark ? "font-[780] text-[#7ecfc8]" : "font-[780] text-[#087f78]"
          }
        >
          Santé
        </strong>
      </span>
    </Link>
  );
}
