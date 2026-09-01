import { ArrowRight } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";

import { ProfessionalCard } from "@/components/home/professional-card";
import { getVerifiedProfessionals } from "@/config/home-professionals";
import { isSupportedLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export async function VerifiedProfessionalsSection() {
  const t = await getTranslations("professionals");
  const locale = await getLocale();
  const professionals = getVerifiedProfessionals(
    isSupportedLocale(locale) ? locale : "fr",
  );

  return (
    <section
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3.2vw,2.25rem)] pb-[clamp(3.25rem,6vw,5.5rem)]"
      aria-labelledby="professionnels-heading"
      id="professionnels"
    >
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-[clamp(1.75rem,3.4vw,2.65rem)]">
          <p className="mb-3 text-[0.8rem] font-[740] tracking-[0.02em] text-[#087f78]">
            {t("eyebrow")}
          </p>
          <div className="flex flex-col gap-3 min-[1025px]:flex-row min-[1025px]:items-end min-[1025px]:justify-between min-[1025px]:gap-8">
            <h2
              className="max-w-[22ch] min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.7vw,2.35rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
              id="professionnels-heading"
            >
              {t("title")}
            </h2>
            <Link
              className="hidden min-h-11 shrink-0 items-center gap-1.5 pb-1 text-[0.85rem] font-[650] text-[#087f78] no-underline transition-colors hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875] min-[1025px]:inline-flex"
              href={pathnames.professionalsHub}
            >
              {t("viewAll")}
              <ArrowRight
                className="rtl:rotate-180"
                aria-hidden="true"
                size={16}
                strokeWidth={2}
              />
            </Link>
          </div>
          <p className="mt-3 max-w-[42rem] text-[clamp(0.94rem,1.1vw,1.02rem)] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
            {t("description")}
          </p>
        </header>

        <ul
          className="m-0 grid list-none grid-cols-1 gap-4 p-0 min-[768px]:grid-cols-2 min-[768px]:gap-4 min-[1180px]:grid-cols-4 min-[1180px]:gap-[1.15rem]"
          aria-label={t("eyebrow")}
          role="list"
        >
          {professionals.map((professional) => (
            <li className="min-w-0" key={professional.slug}>
              <ProfessionalCard
                copy={{
                  availabilityLabel: t(
                    `availability.${professional.availability}`,
                  ),
                  verifiedLabel: t("verified"),
                  viewProfileLabel: t("viewProfile"),
                }}
                professional={professional}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
