import type { CountryCode } from "@annuaire-sante/domain/country";

/** Pure context safe to pass into country-local backend helpers. */
export interface BackendCountryContext {
  readonly countryCode: CountryCode;
}
