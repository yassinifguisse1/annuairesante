import type { PublicOpeningHours } from "@/convex/openingHours/validators";

export type OpeningHoursPlace = { key: string; label: string | null; hours: PublicOpeningHours };

type PlaceLocation = {
  addressLine1?: string | undefined;
  city: { slug: string; name: string | null };
  openingHours: PublicOpeningHours | null;
};

/**
 * The schedules a profile shows: one per place that has (its own or the
 * listing default) hours, or the listing default when there is no place. A
 * single place is shown without a label.
 */
export function openingHoursPlaces(
  places: readonly { label?: string | null | undefined; location: PlaceLocation }[],
  listingDefault: PublicOpeningHours | null,
): OpeningHoursPlace[] {
  if (places.length === 0) {
    return listingDefault ? [{ key: "default", label: null, hours: listingDefault }] : [];
  }
  const located = places.flatMap(({ label, location }): OpeningHoursPlace[] => {
    if (!location.openingHours) return [];
    const address = location.addressLine1 ?? "";
    return [{
      key: `${address}-${location.city.slug}`,
      label: label ?? `${address}${location.city.name ? ` — ${location.city.name}` : ""}`,
      hours: location.openingHours,
    }];
  });
  return located.length === 1 ? [{ ...located[0]!, label: null }] : located;
}
