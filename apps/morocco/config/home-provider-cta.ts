import type { LucideIcon } from "lucide-react";
import { FileUser, MessagesSquare, TrendingUp } from "lucide-react";

export type ProviderBenefitId =
  "create-listing" | "grow-visibility" | "qualified-requests";

export type ProviderBenefitTone = "mint" | "sand" | "blush";

export type ProviderBenefitDefinition = {
  id: ProviderBenefitId;
  icon: LucideIcon;
  tone: ProviderBenefitTone;
};

export type ProviderMediaFrame = {
  src: string;
  altKey: "clinic" | "homeCare" | "clinicSpace" | "oxygen";
};

export const PROVIDER_BENEFIT_DEFINITIONS = [
  { id: "create-listing", icon: FileUser, tone: "mint" },
  { id: "grow-visibility", icon: TrendingUp, tone: "sand" },
  { id: "qualified-requests", icon: MessagesSquare, tone: "blush" },
] as const satisfies readonly ProviderBenefitDefinition[];

export const PROVIDER_MEDIA_FRAMES = [
  {
    src: "/images/professionals/salma-bennani-portrait.jpg",
    altKey: "clinic",
  },
  {
    src: "/images/guides/professionnel-domicile.jpg",
    altKey: "homeCare",
  },
  {
    src: "/images/companies/atlas-medical-cover.jpg",
    altKey: "clinicSpace",
  },
  {
    src: "/images/companies/oxycare-maroc-cover.jpg",
    altKey: "oxygen",
  },
] as const satisfies readonly ProviderMediaFrame[];
