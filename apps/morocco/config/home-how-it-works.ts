import type { LucideIcon } from "lucide-react";
import { MapPin, Phone, Search, UserRoundSearch } from "lucide-react";

export type HowItWorksStepId =
  "recherchez" | "localisez" | "comparez" | "contactez";

export type HowItWorksStepDefinition = {
  id: HowItWorksStepId;
  icon: LucideIcon;
};

export const HOW_IT_WORKS_STEP_DEFINITIONS = [
  { id: "recherchez", icon: Search },
  { id: "localisez", icon: MapPin },
  { id: "comparez", icon: UserRoundSearch },
  { id: "contactez", icon: Phone },
] as const satisfies readonly HowItWorksStepDefinition[];
