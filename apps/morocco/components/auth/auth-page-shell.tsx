import { ArrowLeft } from "lucide-react";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { LanguageSelector } from "@/components/navigation/language-selector";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export async function AuthPageShell({ children }: { children: ReactNode }) {
  const t = await getTranslations("auth");
  const navigation = await getTranslations("navigation");

  return (
    <div className="flex min-h-svh flex-col bg-[#f8f7f2]">
      <header className="border-b border-[#1436341a]">
        <Link
          className="fixed start-4 top-3 z-50 -translate-y-[180%] rounded-lg bg-[#143634] px-4 py-3 text-sm font-semibold text-white focus:translate-y-0"
          href="#contenu-principal"
        >
          {navigation("skipToContent")}
        </Link>

        <div className="mx-auto flex min-h-[4.5rem] max-w-[75rem] items-center justify-between gap-4 px-5 sm:px-8">
          <BrandLogo />
          <div className="flex items-center gap-6">
            <Link
              className="hidden min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-[#38524f] underline-offset-4 hover:text-[#08685e] hover:underline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#08685e] sm:inline-flex"
              href={pathnames.home}
            >
              <ArrowLeft aria-hidden="true" className="rtl:rotate-180" size={16} />
              {t("backHome")}
            </Link>
            <Suspense fallback={<span aria-hidden="true" className="h-11 w-[5.75rem]" />}>
              <LanguageSelector compact />
            </Suspense>
          </div>
        </div>
      </header>

      <main className="grid flex-1 items-start py-12 sm:py-14 lg:items-center lg:py-12" id="contenu-principal">
        <div className="mx-auto grid w-full max-w-[75rem] px-5 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)] lg:gap-14 xl:gap-20">
          <figure className="relative isolate hidden min-h-[clamp(32rem,calc(100svh-10rem),40rem)] items-end overflow-hidden rounded-[1.25rem] bg-[#143634] lg:flex">
            <Image
              alt=""
              className="object-cover object-[center_16%]"
              fill
              loading="eager"
              sizes="(min-width: 1200px) 550px, (min-width: 1024px) 46vw, 1px"
              src="/images/auth-clinic.jpg"
            />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-[#0b2825] via-[#0b2825]/30 via-42% to-transparent" />
            <figcaption className="relative max-w-[29rem] px-8 pt-6 pb-8 font-['Figtree_Variable','Noto_Sans_Variable',sans-serif] text-[clamp(1.65rem,2.6vw,2.25rem)] leading-[1.16] font-semibold text-balance text-white xl:px-10 xl:pb-10">
              {t("workspaceCaption")}
            </figcaption>
          </figure>

          <div className="mx-auto w-full max-w-[26rem] min-w-0 self-center lg:py-4">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
