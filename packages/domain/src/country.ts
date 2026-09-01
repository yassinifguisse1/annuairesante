/** ISO 3166-1 alpha-2 country code. Runtime shape is checked by country config. */
export type CountryCode = Uppercase<string>;

/** ISO 4217 currency code. Runtime shape is checked by country config. */
export type CurrencyCode = Uppercase<string>;

/** BCP 47 language or locale tag. */
export type LocaleCode = string;

/** International dialing prefix including the leading plus sign. */
export type PhonePrefix = `+${number}`;
