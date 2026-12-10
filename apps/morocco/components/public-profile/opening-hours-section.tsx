import { OpeningHoursTable } from "@/components/public-profile/opening-hours";
import type { PublicOpeningHours } from "@/convex/openingHours/validators";

export type OpeningHoursPlace = { key: string; label: string | null; hours: PublicOpeningHours };

/** Opening hours of each place (or the listing default), one table per place. */
export function OpeningHoursPlaces({ places, idPrefix }: Readonly<{ places: readonly OpeningHoursPlace[]; idPrefix: string }>) {
  if (places.length === 1 && places[0]!.label === null) {
    return <OpeningHoursTable hours={places[0]!.hours} />;
  }
  return (
    <div className="grid gap-6">
      {places.map((place, index) => (
        <div key={place.key}>
          {place.label ? (
            <h3 className="text-sm font-semibold text-[#171d1f]" id={`${idPrefix}-${index}`}>
              {place.label}
            </h3>
          ) : null}
          <OpeningHoursTable headingId={place.label ? `${idPrefix}-${index}` : undefined} hours={place.hours} />
        </div>
      ))}
    </div>
  );
}
