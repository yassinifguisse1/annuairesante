import { getTranslations } from "next-intl/server";

import { HomeCareCategoryGroup } from "@/components/home-care/home-care-category-group";
import { HOME_CARE_SERVICES } from "@/config/home-care-directory";
import {
  HOME_CARE_GROUPS,
  type HomeCareGroup,
} from "@/domain/home-care-directory";
import type { AppLocale } from "@/i18n/locales";
import { pathnames } from "@/routing/pathnames";

const GROUP_LABEL_KEYS = {
  care: "groups.care",
  rehab: "groups.rehab",
  assistance: "groups.assistance",
  accompaniment: "groups.accompaniment",
  transport: "groups.transport",
} as const satisfies Record<HomeCareGroup, string>;

export type HomeCareCategoriesSectionProps = {
  locale: AppLocale;
};

export async function HomeCareCategoriesSection({
  locale,
}: HomeCareCategoriesSectionProps) {
  const t = await getTranslations("homeCareDirectory");

  return (
    <section
      aria-labelledby="home-care-categories-heading"
      className="scroll-mt-[5.5rem] px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2.25rem,4.5vw,3.75rem)]"
      id="categories-services"
    >
      <div className="mx-auto max-w-[1800px]">
        <header className="mb-[clamp(1.5rem,3vw,2.35rem)] max-w-[42rem]">
          <p className="mb-3 text-[0.8rem] font-[740] tracking-[0.02em] text-[#087f78]">
            {t("categoriesEyebrow")}
          </p>
          <h2
            className="min-w-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,2.7vw,2.35rem)] leading-[1.12] font-medium tracking-[-0.045em] text-[#171d1f] [overflow-wrap:anywhere] [text-wrap:balance]"
            id="home-care-categories-heading"
          >
            {t("categoriesTitle")}
          </h2>
          <p className="mt-3 text-[clamp(0.94rem,1.1vw,1.02rem)] leading-[1.65] text-[#29464b] [overflow-wrap:anywhere] [text-wrap:pretty]">
            {t("categoriesDescription")}
          </p>
        </header>

        <ul
          aria-label={t("categoriesTitle")}
          className="m-0 grid list-none grid-cols-1 items-start gap-3.5 p-0 min-[768px]:grid-cols-2 min-[768px]:gap-4 min-[1280px]:grid-cols-5 min-[1280px]:gap-[1.15rem]"
          role="list"
        >
          {HOME_CARE_GROUPS.map((group) => (
            <li key={group}>
              <HomeCareCategoryGroup
                group={group}
                items={HOME_CARE_SERVICES.filter(
                  (item) => item.group === group,
                ).map((item) => ({
                  slug: item.slug,
                  name: item.name[locale],
                  href: pathnames.homeCareService(item.slug),
                }))}
                title={t(GROUP_LABEL_KEYS[group])}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
