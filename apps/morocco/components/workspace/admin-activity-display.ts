import type { FunctionReturnType } from "convex/server";

import type { api } from "@/convex/_generated/api";

export type AdminActivity = FunctionReturnType<typeof api.adminOverview.queries.getRecentActivity>;
export type AdminActivityEvent = AdminActivity["events"][number];

export const activityDateOptions = {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Africa/Casablanca",
} as const;

export const activityKindColors = {
  claim: "bg-[#fff1dc] text-[#805020]",
  verification: "bg-[#eaf0fb] text-[#334e7a]",
  authorization: "bg-[#e8f4f0] text-[#155e57]",
};

export function activityLabel(event: AdminActivityEvent) {
  if (event.kind === "authorization") return "authorizationActivity";
  if (event.action === "revoked") return "verificationActivity.revoked";
  return `${event.kind}Activity.${event.action}` as const;
}
