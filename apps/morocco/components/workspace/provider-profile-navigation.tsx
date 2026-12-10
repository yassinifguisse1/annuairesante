import { useTranslations } from "next-intl";

import {
  providerEditorHref,
  providerEditorSections,
  type ProviderActivityType,
  type ProviderEditorSection,
} from "@/domain/account-navigation";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

export function ProviderProfileNavigation({ type, slug, section }: Readonly<{
  type: ProviderActivityType;
  slug: string;
  section: ProviderEditorSection;
}>) {
  const t = useTranslations("provider");

  return (
    <nav aria-label={t("editActivityProfile")} className="flex flex-wrap gap-1 rounded-2xl border border-[#dce6e3] bg-white p-1.5">
      {providerEditorSections[type].map((item) => (
        <Link
          aria-current={item === section ? "page" : undefined}
          className={cn(
            "flex min-h-11 items-center rounded-xl px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#09645f]",
            item === section ? "bg-[#e6f4ef] text-[#09645f]" : "text-[#345459] hover:bg-[#f4f8f7]",
          )}
          href={providerEditorHref(type, slug, item)}
          key={item}
          scroll={false}
        >
          {t(
            type === "company" && item === "profile"
              ? "nav.companyProfile"
              : type === "company" && item === "practical"
                ? "nav.companyPractical"
                : `nav.${item}`,
          )}
        </Link>
      ))}
    </nav>
  );
}
