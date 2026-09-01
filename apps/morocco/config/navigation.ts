import { pathnames } from "@/routing/pathnames";

export const MAIN_NAV_ITEMS = [
  { id: "home", href: pathnames.home },
  { id: "professionals", href: pathnames.professionalsHub },
  { id: "companies", href: pathnames.companiesHub },
  { id: "medicalEquipment", href: pathnames.equipmentHub },
  { id: "homeCare", href: pathnames.homeCareHub },
  { id: "guides", href: pathnames.guidesHub },
] as const;

export type MainNavItemId = (typeof MAIN_NAV_ITEMS)[number]["id"];

export function isActiveNavHref(pathname: string, href: string): boolean {
  if (href === pathnames.home) {
    return pathname === pathnames.home;
  }

  return pathname === href || pathname.startsWith(`${href}/`);
}
