import {
  CityLinkList,
  type CityLinkItem,
} from "@/components/cities/city-link-list";

export type CityHomeServicesSectionProps = {
  title: string;
  label: string;
  links: readonly CityLinkItem[];
};

export function CityHomeServicesSection(props: CityHomeServicesSectionProps) {
  return <CityLinkList {...props} />;
}
