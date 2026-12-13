import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";
import { ArrowRight, FileText, Info, MapPin, Package } from "lucide-react";
import { useTranslations } from "next-intl";

import { CompanyEquipmentList } from "@/components/company/company-equipment-list";
import { CompanyVerifiedBadge } from "@/components/company/company-verified-badge";
import {
  ProductOfferBadges,
  ProductServices,
  useProductPrices,
} from "@/components/company/product-card";
import { ProductGallery } from "@/components/company/product-gallery";
import { LeadContactForm } from "@/components/public-profile/lead-contact-form";
import {
  ProfileActions,
  ProfileSection,
  profileSurfaceClassName,
} from "@/components/public-profile/profile-layout";
import { ProviderMonogram } from "@/components/public-profile/provider-monogram";
import { Breadcrumbs } from "@/components/routing/breadcrumbs";
import type { PublicCompanyProfile, PublicProduct } from "@/convex/publicDirectory/validators";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

const OTHER_PRODUCTS = 6;

export function ProductPage({
  company,
  product,
  name,
  breadcrumbs,
}: {
  company: PublicCompanyProfile;
  product: PublicProduct;
  name: string;
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  const t = useTranslations("companyProfile.product");
  const profile = useTranslations("companyProfile");
  const prices = useProductPrices(product);
  const primaryBranch = company.branches.find((branch) => branch.isPrimary) ?? company.branches[0];
  const contacts = [...company.contactMethods, ...(primaryBranch?.contactMethods ?? [])];
  const city = primaryBranch?.location.city.name;
  const others = company.equipment
    .filter((item) => item.productSlug !== product.productSlug && item.name !== null)
    .slice(0, OTHER_PRODUCTS);
  const offers = [
    ...(product.offersSale ? [{ key: "sale", label: t("salePrice"), price: prices.sale }] : []),
    ...(product.offersRental
      ? [{ key: "rental", label: t("rentalPrice"), price: prices.rental }]
      : []),
  ];

  return (
    <article>
      <Breadcrumbs items={breadcrumbs} />
      <div
        className={profileSurfaceClassName(
          "mt-5 grid min-w-0 gap-6 rounded-[2rem] p-3 min-[900px]:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] min-[900px]:gap-9",
        )}
      >
        <ProductGallery images={product.images} name={name} />
        <div className="flex min-w-0 flex-col gap-4 px-2 pb-4 min-[900px]:py-4 min-[900px]:pe-6">
          <div className="min-w-0">
            {product.slug && product.typeName ? (
              <Link
                className="inline-flex min-h-8 items-center text-[0.95rem] font-semibold text-[#087f78] hover:underline"
                href={pathnames.equipment(product.slug)}
              >
                {product.typeName}
              </Link>
            ) : null}
            <h1 className="m-0 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.7rem,3vw,2.4rem)] leading-[1.12] font-semibold tracking-[-0.035em] text-[#11201f] [overflow-wrap:anywhere] [text-wrap:balance]">
              <bdi>{name}</bdi>
            </h1>
            {product.brand ? (
              <p className="m-0 mt-1.5 text-[#3b5559] [overflow-wrap:anywhere]">
                {t("brand", { brand: product.brand })}
              </p>
            ) : null}
          </div>
          <ProductOfferBadges product={product} />
          {offers.length > 0 ? (
            <dl className="m-0 grid gap-2 min-[480px]:grid-cols-2">
              {offers.map(({ key, label, price }) => (
                <div className="min-w-0 rounded-2xl bg-[#f5f9f8] px-4 py-3" key={key}>
                  <dt className="text-xs font-semibold text-[#0b6f69]">{label}</dt>
                  <dd
                    className={
                      price
                        ? "m-0 mt-1 text-[1.35rem] font-semibold tracking-[-0.02em] text-[#171d1f]"
                        : "m-0 mt-1 text-[#567176]"
                    }
                  >
                    <bdi>{price ?? prices.onRequest}</bdi>
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}
          <ProductServices product={product} />
          <div className="grid gap-2.5 min-[520px]:flex min-[520px]:flex-wrap [&>a]:w-full min-[520px]:[&>a]:w-auto">
            <ProfileActions
              contacts={contacts}
              labels={{
                sendRequest: t("request"),
                call: profile("call"),
                whatsapp: profile("whatsapp"),
              }}
            />
          </div>
          <p className="m-0 flex items-start gap-2 text-[0.82rem] leading-5 text-[#567176]">
            <Info aria-hidden="true" className="mt-0.5 shrink-0" size={14} />
            {t("noPayment")}
          </p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 min-[1024px]:grid-cols-[minmax(0,1fr)_minmax(20rem,25rem)] min-[1024px]:items-start min-[1024px]:gap-8">
        <div className="grid min-w-0 gap-5">
          <ProfileSection icon={FileText} id="product-description" title={t("description")}>
            <p
              className="m-0 max-w-[70ch] leading-7 whitespace-pre-line text-[#29464b] [overflow-wrap:anywhere]"
              dir="auto"
            >
              {product.description ?? t("noDescription")}
            </p>
          </ProfileSection>
          {others.length > 0 ? (
            <ProfileSection
              icon={Package}
              id="product-others"
              title={t("others", { name: company.displayName })}
            >
              <CompanyEquipmentList companySlug={company.slug} equipment={others} />
            </ProfileSection>
          ) : null}
        </div>
        <aside className="grid min-w-0 gap-5">
          <section
            aria-labelledby="product-company"
            className={profileSurfaceClassName("grid gap-4 p-5")}
          >
            <h2 className="m-0 text-sm font-semibold text-[#567176]" id="product-company">
              {t("offeredBy")}
            </h2>
            <div className="flex min-w-0 items-center gap-3">
              <ProviderMonogram
                image={company.profileImage}
                name={company.displayName}
                seed={company.slug}
                shape="organization"
              />
              <div className="min-w-0">
                <p className="m-0 font-semibold text-[#171d1f] [overflow-wrap:anywhere]">
                  <bdi>{company.displayName}</bdi>
                </p>
                {city ? (
                  <p className="m-0 flex items-center gap-1 text-sm text-[#567176]">
                    <MapPin aria-hidden="true" size={13} />
                    {city}
                  </p>
                ) : null}
              </div>
            </div>
            {company.verified ? (
              <div className="flex">
                <CompanyVerifiedBadge
                  ariaLabel={profile("verifiedAria")}
                  label={profile("verified")}
                />
              </div>
            ) : null}
            <Link
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold text-[#09645f] no-underline shadow-[0_0_0_1px_rgba(8,127,120,0.35)] hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
              href={pathnames.company(company.slug)}
            >
              {t("viewCompany")}
              <ArrowRight aria-hidden="true" className="rtl:-scale-x-100" size={15} />
            </Link>
          </section>
          <LeadContactForm
            contactLabels={{
              phone: profile("phone"),
              whatsapp: profile("whatsapp"),
              email: profile("email"),
              website: profile("website"),
            }}
            contacts={contacts}
            product={{ name, productSlug: product.productSlug }}
            slug={company.slug}
            targetType="company"
          />
        </aside>
      </div>
    </article>
  );
}
