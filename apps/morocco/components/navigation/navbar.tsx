import { Menu, X } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Suspense } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { AuthAccountControl } from "@/components/auth/auth-account-control";
import { LanguageSelector } from "@/components/navigation/language-selector";
import { NavigationLinks } from "@/components/navigation/navigation-links";
import { AddActivityLink } from "@/components/workspace/add-activity-link";
import { MAIN_NAV_ITEMS } from "@/config/navigation";
import { Link } from "@/i18n/navigation";

async function MainNavigation({ variant }: { variant: "desktop" | "mobile" }) {
  const t = await getTranslations("navigation");
  const items = MAIN_NAV_ITEMS.map((item) => ({
    href: item.href,
    label: t(item.id),
  }));

  return (
    <NavigationLinks items={items} label={t("mainNav")} variant={variant} />
  );
}

export async function Navbar() {
  const t = await getTranslations("navigation");

  return (
    <header className="sticky top-0 z-50 border-b border-[#142d3214] bg-[#fcfcfa]/90 backdrop-blur-lg ">
      <Link
        className="fixed top-3 z-[100] -translate-y-[180%] rounded-full bg-[#142d32] px-4 py-3 text-sm font-bold text-white transition-transform focus:translate-y-0 motion-reduce:transition-none inset-inline-start-3"
        href="#contenu-principal"
      >
        {t("skipToContent")}
      </Link>
      <div className="mx-auto grid min-h-[4.25rem] max-w-[1800px] grid-cols-[auto_1fr_auto] items-center gap-2 px-3 min-[641px]:min-h-[4.65rem] min-[641px]:gap-6 min-[641px]:px-[clamp(1rem,3vw,2.25rem)]">
        <BrandLogo />
        <MainNavigation variant="desktop" />
        <div className="hidden items-center justify-end gap-2 min-[1280px]:flex">
          <Suspense>
            <LanguageSelector compact />
          </Suspense>
          <AuthAccountControl />
          <AddActivityLink />
        </div>

        <details className="group/menu relative col-start-3 justify-self-end min-[1280px]:hidden">
          <summary
            className="grid size-[46px] list-none place-items-center rounded-full border border-[#142d321c] bg-white text-[#142d32] focus-visible:outline-3 focus-visible:outline-[#087f7875] [&::-webkit-details-marker]:hidden"
            aria-label={t("openMenu")}
          >
            <Menu
              className="group-open/menu:hidden"
              aria-hidden="true"
              size={22}
            />
            <X
              className="hidden group-open/menu:block"
              aria-hidden="true"
              size={22}
            />
          </summary>
          <div className="absolute inset-e-0 top-[calc(100%+0.7rem)] max-h-[calc(100dvh-6rem)] w-[min(23rem,calc(100vw-2rem))] overflow-y-auto rounded-[1.25rem] border border-[#142d321c] bg-white/98 p-3 shadow-[0_18px_45px_rgba(35,65,67,0.14)]">
            <MainNavigation variant="mobile" />
            <div className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] gap-2 border-t border-[#142d321c] pt-2.5">
              <Suspense>
                <LanguageSelector />
              </Suspense>
              <AuthAccountControl layout="stack" />
              <AddActivityLink className="col-span-full" fullWidth />
            </div>
          </div>
        </details>
      </div>
    </header>
  );
}
