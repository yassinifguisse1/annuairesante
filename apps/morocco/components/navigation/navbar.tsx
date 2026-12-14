import { getTranslations } from "next-intl/server";

import { Suspense } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { AuthAccountControl } from "@/components/auth/auth-account-control";
import { LanguageSelector } from "@/components/navigation/language-selector";
import { MobileSiteMenu } from "@/components/navigation/mobile-site-menu";
import { NavigationLinks } from "@/components/navigation/navigation-links";
import { PublicNavbarContent } from "@/components/navigation/public-navbar";
import { AddActivityLink } from "@/components/workspace/add-activity-link";
import { FollowUpBell } from "@/components/workspace/follow-up-bell";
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
        className="sr-only rounded-full bg-[#142d32] text-sm font-bold text-white no-underline shadow-[0_12px_28px_rgba(20,45,50,0.24)] focus-visible:not-sr-only focus-visible:fixed focus-visible:px-4 focus-visible:py-3 focus-visible:start-3 focus-visible:top-3 focus-visible:z-[100] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href="#contenu-principal"
      >
        {t("skipToContent")}
      </Link>
      <div className="relative mx-auto grid min-h-[4.25rem] max-w-[1800px] grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 px-3 sm:px-5 min-[641px]:min-h-[4.65rem] min-[1440px]:gap-5 min-[1440px]:px-6">
        <BrandLogo />
        <PublicNavbarContent
          publicContent={
            <>
              <MainNavigation variant="desktop" />
              <div className="hidden items-center justify-end gap-2 min-[1440px]:flex">
                <Suspense>
                  <LanguageSelector compact />
                </Suspense>
                <AuthAccountControl />
                <AddActivityLink />
              </div>

              <MobileSiteMenu label={t("openMenu")}>
                <MainNavigation variant="mobile" />
                <div className="mt-2.5 grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] items-start gap-2 border-t border-[#142d321c] pt-2.5">
                  <Suspense>
                    <LanguageSelector />
                  </Suspense>
                  <AuthAccountControl layout="stack" />
                  <AddActivityLink className="col-span-full" fullWidth />
                </div>
              </MobileSiteMenu>
            </>
          }
          workspaceContent={
            <>
              <div className="col-start-3 hidden items-center justify-end gap-2 sm:flex">
                <FollowUpBell />
                <Suspense>
                  <LanguageSelector compact />
                </Suspense>
                <AuthAccountControl />
              </div>

              <MobileSiteMenu className="sm:hidden" label={t("openMenu")}>
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,9rem),1fr))] items-start gap-2">
                  <div className="col-span-full">
                    <FollowUpBell layout="stack" />
                  </div>
                  <Suspense>
                    <LanguageSelector />
                  </Suspense>
                  <AuthAccountControl layout="stack" />
                </div>
              </MobileSiteMenu>
            </>
          }
        />
      </div>
    </header>
  );
}
