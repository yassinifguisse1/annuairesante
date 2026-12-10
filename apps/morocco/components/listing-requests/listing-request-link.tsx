import { Flag } from "lucide-react";
import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

/** Public profile link to the correction / removal request form (Law 09-08). */
export async function ListingRequestLink({ kind, slug }: { kind: "professional" | "company"; slug: string }) {
  const t = await getTranslations("listingRequest");
  return (
    <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-[#567176]">
      <Flag aria-hidden="true" className="shrink-0" size={16} />
      <span>{t("linkIntro")}</span>
      <Link
        className="inline-flex min-h-11 items-center font-semibold text-[#09645f] underline underline-offset-4 hover:text-[#074c48] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#087f7875]"
        href={kind === "professional" ? pathnames.professionalRequest(slug) : pathnames.companyRequest(slug)}
        prefetch={false}
        rel="nofollow"
      >
        {t("link")}
      </Link>
    </p>
  );
}
