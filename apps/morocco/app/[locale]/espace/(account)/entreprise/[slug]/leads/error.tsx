"use client";

import { LeadRouteError } from "@/components/workspace/leads/lead-route-states";

export default function CompanyLeadsError({ reset }: { reset: () => void }) {
  return <LeadRouteError reset={reset} />;
}
