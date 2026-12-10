import { Suspense } from "react";
import { getTranslations } from "next-intl/server";

import { FooterLocaleSwitcher } from "@/components/footer/footer-locale-switcher";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export async function FooterBottomBar() {
  const t = await getTranslations("footer");
  const legalLinks = [
    { label: t("legal.legalNotice"), href: pathnames.legalNotice },
    { label: t("legal.privacy"), href: pathnames.privacyNotice },
    { label: t("legal.terms"), href: pathnames.termsOfUse },
    { label: t("legal.cookies"), href: pathnames.cookiePolicy },
  ] as const;

  return (
    <div className="border-t border-white/10">
      <div className="mx-auto flex max-w-[1800px] flex-col gap-4 px-[clamp(0.75rem,2vw,1.8rem)] py-5 min-[768px]:flex-row min-[768px]:items-center min-[768px]:justify-between min-[768px]:gap-6">
        <div className="flex min-w-0 flex-col gap-3 min-[768px]:flex-row min-[768px]:flex-wrap min-[768px]:items-center min-[768px]:gap-x-5 min-[768px]:gap-y-2">
          <p className="text-[0.8rem] font-[650] text-[#c5d4d6]">
            {t("copyright")}
          </p>
          <nav aria-label={t("legalNavLabel")}>
            <ul className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0">
              {legalLinks.map((link) => (
                <li className="min-w-0" key={link.href}>
                  <Link
                    className="inline-flex min-h-10 items-center text-[0.78rem] text-[#b7c6c8] no-underline transition-colors [overflow-wrap:anywhere] hover:text-white focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#7ecfc8]"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Suspense>
          <FooterLocaleSwitcher />
        </Suspense>
      </div>
    </div>
  );
}
