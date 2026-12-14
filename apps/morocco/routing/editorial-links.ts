import type { RelatedEntityLink } from "../domain/editorial.ts";
import { createRoutes } from "./routes.ts";

export function resolveRelatedEntityHref(
  locale: string,
  link: RelatedEntityLink,
): `/${string}` {
  const routes = createRoutes(locale);

  switch (link.kind) {
    case "equipment":
      return routes.equipment(link.primarySlug);
    case "equipment-city":
      return routes.equipmentCity(link.primarySlug, link.citySlug ?? "");
    case "home-care-service":
      return routes.homeCareService(link.primarySlug);
    case "specialty-city":
      return routes.specialtyCity(link.primarySlug, link.citySlug ?? "");
    case "home-care-service-city":
      return routes.homeCareServiceCity(link.primarySlug, link.citySlug ?? "");
    case "specialty":
      return routes.specialty(link.primarySlug);
    case "professional":
      return routes.professional(link.primarySlug);
    case "company":
      return routes.company(link.primarySlug);
    case "city":
      return routes.city(link.primarySlug);
  }
}
