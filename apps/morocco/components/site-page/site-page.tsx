import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";

import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { AppLocale } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import type { SitePageKey } from "@/seo/builders";
import { getStaticMessages } from "@/seo/messages";

type SectionCopy = { readonly title: string; readonly text: string; readonly link?: string };

/** The About and Contact pages: an introduction, then one card per need. */
export function SitePage({
  locale,
  page,
  breadcrumbs,
  links,
  slots = {},
  hidden = [],
}: {
  locale: AppLocale;
  page: SitePageKey;
  breadcrumbs: readonly BreadcrumbItem[];
  links: Readonly<Record<string, string>>;
  slots?: Readonly<Record<string, ReactNode>>;
  hidden?: readonly string[];
}) {
  const copy = getStaticMessages(locale).sitePages[page];
  const sections = Object.entries(copy.sections as Record<string, SectionCopy>).filter(
    ([key]) => !hidden.includes(key),
  );

  return (
    <main
      className="px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(1.5rem,3vw,2.5rem)] pb-[clamp(3rem,5vw,4.5rem)]"
      data-testid={`site-page-${page}`}
      id="contenu-principal"
    >
      <div className="mx-auto max-w-[1800px]">
        <header className="rounded-[clamp(1.4rem,3vw,2.25rem)] border border-[#dce8e6] bg-[linear-gradient(120deg,#eef7f5_0%,#f6f8f3_55%,#f8f4ee_100%)] px-[clamp(1rem,4vw,4rem)] py-[clamp(1.5rem,4vw,3.5rem)]">
          <Breadcrumbs items={breadcrumbs} />
          <h1 className="mt-7 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(2rem,4.5vw,3.6rem)] leading-[1.06] font-medium tracking-[-0.04em] text-[#171d1f] [text-wrap:balance]">
            {copy.title}
          </h1>
          <p className="mt-5 max-w-[48rem] text-[clamp(0.96rem,1.3vw,1.08rem)] leading-7 text-[#29464b] [text-wrap:pretty]">
            {copy.intro}
          </p>
        </header>

        <div className="mt-[clamp(1.25rem,2.5vw,2rem)] grid gap-4 min-[768px]:grid-cols-2 min-[1200px]:grid-cols-3">
          {sections.map(([key, section]) => {
            const href = links[key];
            return (
              <section
                className="flex min-w-0 flex-col rounded-[1.5rem] border border-[#dce8e6] bg-white p-[clamp(1.1rem,2vw,1.75rem)]"
                id={key}
                key={key}
              >
                <h2 className="font-['Figtree_Variable','Avenir_Next',sans-serif] text-[1.2rem] font-semibold tracking-[-0.02em] text-[#171d1f]">
                  {section.title}
                </h2>
                <p className="mt-3 text-[0.95rem] leading-7 text-[#29464b] [text-wrap:pretty]">
                  {section.text}
                </p>
                {slots[key] ? <div className="mt-3">{slots[key]}</div> : null}
                {href && section.link ? (
                  <Link
                    className="mt-auto inline-flex min-h-11 w-fit items-center gap-2 pt-3 text-sm font-[650] text-[#087f78] no-underline hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
                    href={href}
                  >
                    {section.link}
                    <ArrowRight aria-hidden="true" className="rtl:rotate-180" size={16} />
                  </Link>
                ) : null}
              </section>
            );
          })}
        </div>
      </div>
    </main>
  );
}
