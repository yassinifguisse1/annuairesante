import {
  CityLinkList,
  type CityLinkItem,
} from "@/components/cities/city-link-list";

export type CitySpecialtiesSectionProps = {
  title: string;
  label: string;
  links: readonly CityLinkItem[];
};

export function CitySpecialtiesSection(props: CitySpecialtiesSectionProps) {
  return <CityLinkList {...props} />;
}
