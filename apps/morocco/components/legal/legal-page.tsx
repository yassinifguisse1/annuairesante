import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { Scale } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";
import { LEGAL_PAGE_KEYS, type LegalPageKey } from "@/seo/builders";
import { getStaticMessages } from "@/seo/messages";

type LegalSectionCopy = {
  readonly title: string;
  readonly items?: Readonly<Record<string, string>>;
} & Readonly<Record<string, unknown>>;

/** Content inserted into a section, after a given paragraph (default: at the end). */
export type LegalSectionSlot = {
  readonly after?: string;
  readonly node: ReactNode;
};

const LEGAL_PAGE_PATHS = {
  legalNotice: pathnames.legalNotice,
  privacyNotice: pathnames.privacyNotice,
  termsOfUse: pathnames.termsOfUse,
  cookiePolicy: pathnames.cookiePolicy,
} as const satisfies Record<LegalPageKey, string>;

function sectionParagraphs(section: LegalSectionCopy): [string, string][] {
  return Object.entries(section)
    .filter((entry): entry is [string, string] => /^p\d+$/.test(entry[0]) && typeof entry[1] === "string")
    .sort(([left], [right]) => Number(left.slice(1)) - Number(right.slice(1)));
}

export async function LegalPage({
  locale,
  page,
  breadcrumbs,
  slots = {},
}: {
  locale: AppLocale;
  page: LegalPageKey;
  breadcrumbs: readonly BreadcrumbItem[];
  slots?: Readonly<Partial<Record<string, LegalSectionSlot>>>;
}) {
  const t = await getTranslations("legal");
  const footer = await getTranslations("footer.legal");
  const copy = getStaticMessages(locale).legal.pages[page];
  const sections = Object.entries(
    copy.sections as unknown as Record<string, LegalSectionCopy>,
  );
  const related = LEGAL_PAGE_KEYS.filter((key) => key !== page);
  const relatedLabel: Record<LegalPageKey, string> = {
    legalNotice: footer("legalNotice"),
    privacyNotice: footer("privacy"),
    termsOfUse: footer("terms"),
    cookiePolicy: footer("cookies"),
  };

  return (
    <main data-testid={`legal-page-${page}`} id="contenu-principal">
      <section className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)]">
        <div className="mx-auto max-w-[1800px] rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#dce8e6] bg-[linear-gradient(120deg,#eef7f5_0%,#f6f8f3_55%,#f8f4ee_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4vw,3.5rem)]">
          <div className="max-w-[64rem]">
            <Breadcrumbs items={breadcrumbs} />
            <p className="mt-7 flex items-center gap-2 text-xs font-bold tracking-[0.04em] text-[#09645f]">
              <Scale aria-hidden="true" size={16} />
              {copy.eyebrow}
            </p>
            <h1 className="mt-3 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4.5vw,3.6rem)] leading-[1.02] font-medium tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
              {copy.title}
            </h1>
            <p className="mt-5 max-w-[48rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
              {copy.intro}
            </p>
          </div>
        </div>
      </section>

      <div className="px-[clamp(0.75rem,2vw,1.8rem)] py-[clamp(2rem,4vw,3.5rem)]">
        <div className="mx-auto grid max-w-[1800px] gap-10 min-[1024px]:grid-cols-[16rem_minmax(0,48rem)]">
          <nav aria-label={t("tocLabel")} className="min-[1024px]:sticky min-[1024px]:top-24 min-[1024px]:self-start">
            <p className="text-xs font-bold tracking-[0.04em] text-[#567176]">{t("tocLabel")}</p>
            <ol className="mt-3 grid list-none gap-1 p-0">
              {sections.map(([key, section]) => (
                <li key={key}>
                  <a
                    className="inline-flex min-h-9 items-center text-sm text-[#087f78] no-underline hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                    href={`#section-${key}`}
                  >
                    {section.title}
                  </a>
                </li>
              ))}
            </ol>
          </nav>

          <article className="grid gap-10">
            {sections.map(([key, section]) => {
              const slot = slots[key];
              const paragraphs = sectionParagraphs(section);
              const slotIndex = slot?.after
                ? paragraphs.findIndex(([paragraphKey]) => paragraphKey === slot.after)
                : paragraphs.length - 1;
              return (
                <section
                  aria-labelledby={`section-${key}-title`}
                  className="grid scroll-mt-24 gap-4"
                  id={`section-${key}`}
                  key={key}
                >
                  <h2
                    className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.45rem] font-semibold tracking-[-0.02em] text-[#171d1f]"
                    id={`section-${key}-title`}
                  >
                    {section.title}
                  </h2>
                  {paragraphs.length === 0 && slot ? slot.node : null}
                  {paragraphs.map(([paragraphKey, text], index) => (
                    <div className="grid gap-4" key={paragraphKey}>
                      <p className="m-0 text-[0.98rem] leading-7 text-[#29464b] [text-wrap:pretty]">{text}</p>
                      {slot && index === slotIndex ? slot.node : null}
                    </div>
                  ))}
                  {section.items ? (
                    <ul className="m-0 grid gap-2 ps-5 text-[0.98rem] leading-7 text-[#29464b]">
                      {Object.entries(section.items).map(([itemKey, item]) => (
                        <li key={itemKey}>{item}</li>
                      ))}
                    </ul>
                  ) : null}
                </section>
              );
            })}

            <nav aria-label={t("relatedLabel")} className="border-t border-[#dce8e6] pt-6">
              <p className="text-xs font-bold tracking-[0.04em] text-[#567176]">{t("relatedLabel")}</p>
              <ul className="mt-3 flex list-none flex-wrap gap-x-6 gap-y-2 p-0">
                {related.map((key) => (
                  <li key={key}>
                    <Link
                      className="inline-flex min-h-10 items-center text-sm font-[650] text-[#087f78] no-underline hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                      href={LEGAL_PAGE_PATHS[key]}
                    >
                      {relatedLabel[key]}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </article>
        </div>
      </div>
    </main>
  );
}

export { LEGAL_PAGE_PATHS };
