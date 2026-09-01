import type { LucideIcon } from "lucide-react";
import { LockKeyhole, Scale, ScanSearch, ShieldCheck } from "lucide-react";

export type TrustItemId = "verified" | "moderated" | "privacy" | "transparency";

export type TrustItemDefinition = {
  id: TrustItemId;
  icon: LucideIcon;
};

export const TRUST_ITEM_DEFINITIONS = [
  { id: "verified", icon: ShieldCheck },
  { id: "moderated", icon: ScanSearch },
  { id: "privacy", icon: LockKeyhole },
  { id: "transparency", icon: Scale },
] as const satisfies readonly TrustItemDefinition[];
