import type { BreadcrumbItem } from "@annuaire-sante/seo/contracts";

import { canonicalAbsolute } from "@/seo/document";

export function buildEquipmentDirectoryJsonLd(options: {
  breadcrumbs: readonly BreadcrumbItem[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: options.breadcrumbs.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: canonicalAbsolute(item.path),
    })),
  };
}
