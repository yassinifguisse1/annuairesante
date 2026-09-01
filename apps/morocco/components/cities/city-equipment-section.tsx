import {
  CityLinkList,
  type CityLinkItem,
} from "@/components/cities/city-link-list";

export type CityEquipmentSectionProps = {
  title: string;
  label: string;
  links: readonly CityLinkItem[];
};

export function CityEquipmentSection(props: CityEquipmentSectionProps) {
  return <CityLinkList {...props} />;
}
