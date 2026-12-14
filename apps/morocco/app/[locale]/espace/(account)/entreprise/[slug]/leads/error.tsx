"use client";

import { LeadRouteError } from "@/components/workspace/leads/lead-route-states";

export default function CompanyLeadsError({ error, reset }: { error: Error; reset: () => void }) {
  return <LeadRouteError error={error} reset={reset} />;
}
