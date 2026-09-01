import { CITY_DIRECTORY, localizeCityDirectoryEntry } from "./city-directory.ts";
import type { CityContextKey } from "../domain/city-directory.ts";
import type { AppLocale } from "../i18n/locales.ts";
import { pathnames } from "../routing/pathnames.ts";

export type { CityContextKey };

export type PopularCity = {
  slug: string;
  name: string;
  href: string;
  featured?: boolean;
  image: {
    src: string;
    alt: string;
  };
  contextKey: CityContextKey;
};

export function getPopularCities(locale: AppLocale = "fr"): PopularCity[] {
  return CITY_DIRECTORY.filter((city) => city.active && city.listedOnHub).map(
    (city) => {
      const localized = localizeCityDirectoryEntry(city, locale);

      return {
        slug: city.slug,
        name: localized.name,
        href: pathnames.city(city.slug),
        featured: city.featured,
        image: localized.image,
        contextKey: city.contextKey,
      };
    },
  );
}
