import type { CityDiscoveryIntent } from "../domain/city-directory.ts";
import { pathnames } from "../routing/pathnames.ts";

export const CITY_DISCOVERY_INTENTS = [
  { id: "cardiologue", kind: "specialty", slug: "cardiologue" },
  {
    id: "infirmier-a-domicile",
    kind: "home-care",
    slug: "infirmier-a-domicile",
  },
  { id: "lit-medicalise", kind: "equipment", slug: "lit-medicalise" },
  { id: "materiel-medical", kind: "equipment-hub" },
  {
    id: "concentrateur-oxygene",
    kind: "equipment",
    slug: "concentrateur-oxygene",
  },
] as const satisfies readonly CityDiscoveryIntent[];

export function resolveCityDiscoveryHref(
  intentId: string,
  citySlug: string,
): `/${string}` | undefined {
  const intent = CITY_DISCOVERY_INTENTS.find((item) => item.id === intentId);
  if (!intent) return undefined;

  if (intent.kind === "equipment-hub") {
    return pathnames.equipmentHub;
  }

  if (intent.kind === "specialty" && intent.slug) {
    return pathnames.specialtyCity(intent.slug, citySlug) as `/${string}`;
  }

  if (intent.kind === "home-care" && intent.slug) {
    return pathnames.homeCareServiceCity(intent.slug, citySlug) as `/${string}`;
  }

  if (intent.kind === "equipment" && intent.slug) {
    return pathnames.equipmentCity(intent.slug, citySlug) as `/${string}`;
  }

  return undefined;
}
