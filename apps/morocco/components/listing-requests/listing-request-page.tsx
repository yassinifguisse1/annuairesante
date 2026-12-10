import { ArrowLeft } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { ListingRequestForm } from "@/components/listing-requests/listing-request-form";
import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export async function ListingRequestPage({ kind, slug, displayName }: {
  kind: "professional" | "company";
  slug: string;
  displayName: string;
}) {
  const t = await getTranslations("listingRequest");
  return (
    <main className="mx-auto w-full max-w-3xl px-4 pt-[clamp(2rem,4vw,3.5rem)] pb-[clamp(3rem,6vw,5rem)]" id="contenu-principal">
      <Link
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#09645f] hover:underline focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href={kind === "professional" ? pathnames.professional(slug) : pathnames.company(slug)}
      >
        <ArrowLeft aria-hidden="true" className="shrink-0 rtl:-scale-x-100" size={16} />
        {t("back", { name: displayName })}
      </Link>
      <h1 className="mt-4 font-['Figtree_Variable','Avenir_Next',sans-serif] text-[clamp(1.9rem,4vw,2.8rem)] leading-tight font-semibold tracking-[-0.04em] text-[#171d1f] text-balance">
        {t("title")}
      </h1>
      <p className="mt-2 text-base font-semibold text-[#29464b] wrap-anywhere"><bdi>{displayName}</bdi></p>
      <p className="mt-3 text-pretty text-sm leading-6 text-[#567176]">{t("intro")}</p>
      <div className="mt-8 rounded-[1.25rem] border border-[#142d3214] bg-white px-5 py-6 min-[768px]:px-7">
        <ListingRequestForm slug={slug} targetKind={kind} />
      </div>
    </main>
  );
}
