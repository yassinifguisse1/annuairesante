import type {
  CountryCode,
  CurrencyCode,
  LocaleCode,
  PhonePrefix,
} from "@annuaire-sante/domain/country";

export interface CountryConfig {
  readonly countryCode: CountryCode;
  readonly countryName: string;
  readonly currency: CurrencyCode;
  readonly defaultLocale: LocaleCode;
  readonly phonePrefix: PhonePrefix;
  readonly siteName: string;
  readonly supportedLocales: readonly LocaleCode[];
  readonly publishedLocales?: readonly LocaleCode[];
}

export function defineCountryConfig<const TConfig extends CountryConfig>(
  config: TConfig,
): TConfig {
  if (!/^[A-Z]{2}$/.test(config.countryCode)) {
    throw new Error("countryCode must be an ISO alpha-2 code");
  }

  if (!/^[A-Z]{3}$/.test(config.currency)) {
    throw new Error("currency must be an ISO 4217 code");
  }

  if (!config.supportedLocales.includes(config.defaultLocale)) {
    throw new Error("defaultLocale must be included in supportedLocales");
  }

  const publishedLocales = getPublishedLocales(config);

  if (
    publishedLocales.some((locale) => !config.supportedLocales.includes(locale))
  ) {
    throw new Error("publishedLocales must be a subset of supportedLocales");
  }

  return Object.freeze(config);
}

export function getPublishedLocales(
  config: CountryConfig,
): readonly LocaleCode[] {
  return config.publishedLocales ?? [config.defaultLocale];
}
