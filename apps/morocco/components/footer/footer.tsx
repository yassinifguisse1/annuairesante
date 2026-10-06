import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { BrandLogo } from "@/components/brand/brand-logo";
import { FooterBottomBar } from "@/components/footer/footer-bottom-bar";
import { FooterColumn } from "@/components/footer/footer-column";
import { FooterLinkGroup } from "@/components/footer/footer-link-group";
import { getFooterCityLinks, getFooterPathnames } from "@/config/footer";
import { pathnames } from "@/routing/pathnames";
import { requireAppLocale } from "@/routing/resolve";

export async function Footer() {
  const t = await getTranslations("footer");
  const locale = requireAppLocale(await getLocale());
  const paths = getFooterPathnames();
  const cityLinks = getFooterCityLinks(locale);

  const groups = [
    {
      id: "professionals",
      title: t("groups.professionals.title"),
      links: [
        { label: t("groups.professionals.doctors"), href: paths.doctors },
        { label: t("groups.professionals.nurses"), href: paths.nurses },
        {
          label: t("groups.professionals.physiotherapists"),
          href: paths.physiotherapists,
        },
        {
          label: t("groups.professionals.physicalTherapists"),
          href: paths.professionalsHub,
        },
        {
          label: t("groups.professionals.homeProfessionals"),
          href: paths.homeCareHub,
        },
        {
          label: t("groups.professionals.viewAll"),
          href: paths.professionalsHub,
        },
      ],
    },
    {
      id: "services",
      title: t("groups.services.title"),
      links: [
        {
          label: t("groups.services.medicalEquipment"),
          href: paths.equipmentHub,
        },
        {
          label: t("groups.services.equipmentRental"),
          href: paths.equipmentHub,
        },
        { label: t("groups.services.oxygen"), href: paths.oxygen },
        { label: t("groups.services.homeCare"), href: paths.homeCareHub },
        { label: t("groups.services.elderlyCare"), href: paths.elderlyCare },
        { label: t("groups.services.ambulance"), href: paths.ambulance },
        { label: t("groups.services.viewAll"), href: paths.companiesHub },
      ],
    },
    {
      id: "cities",
      title: t("groups.cities.title"),
      links: [
        ...cityLinks.map((city) => ({
          label: city.name,
          href: paths.city(city.slug),
        })),
        { label: t("groups.cities.viewAll"), href: paths.citiesHub },
      ],
    },
    {
      id: "directory",
      title: t("groups.directory.title"),
      links: [
        { label: t("groups.directory.about"), href: "#a-propos" },
        { label: t("groups.directory.guides"), href: paths.guidesHub },
        { label: t("groups.directory.addActivity"), href: paths.addActivity },
        { label: t("groups.directory.login"), href: pathnames.signIn },
        { label: t("groups.directory.verification"), href: paths.verification },
        { label: t("groups.directory.contact"), href: "#contact" },
      ],
    },
  ] as const;

  return (
    <footer
      className="bg-[#142d32] text-[#e8eef0] rounded-t-4xl"
      aria-label={t("landmarkLabel")}
    >
      <div className="mx-auto max-w-450 px-[clamp(0.75rem,2vw,1.8rem)] pt-[clamp(2.25rem,4.5vw,3.5rem)] pb-[clamp(1.5rem,3vw,2.25rem)]">
        <div className="grid min-w-0 grid-cols-1 gap-10 min-[768px]:grid-cols-2 min-[768px]:gap-x-8 min-[768px]:gap-y-10 min-[1024px]:grid-cols-3 min-[1280px]:grid-cols-[minmax(0,1.2fr)_repeat(4,minmax(0,0.85fr))] min-[1280px]:gap-x-8">
          <FooterColumn>
            <BrandLogo tone="on-dark" />
            <p className="mt-4 max-w-[28ch] text-[0.92rem] leading-[1.65] text-[#c5d4d6] [overflow-wrap:anywhere] [text-wrap:pretty]">
              {t("description")}
            </p>
            <p className="mt-3 text-[0.75rem] leading-snug font-[650] text-[#9bb0b3] [overflow-wrap:anywhere]">
              {t("trustLine")}
            </p>
          </FooterColumn>

          {groups.map((group) => (
            <FooterLinkGroup
              headingId={`footer-${group.id}`}
              key={group.id}
              links={group.links}
              title={group.title}
            />
          ))}
        </div>

        <p
          className="mt-[clamp(1.75rem,3.2vw,2.5rem)] max-w-[46rem] text-[0.8rem] leading-[1.6] text-[#9bb0b3] [overflow-wrap:anywhere] [text-wrap:pretty]"
          role="note"
        >
          {t("disclaimer")}
        </p>
      </div>

      <Suspense>
        <FooterBottomBar />
      </Suspense>
    </footer>
  );
}
