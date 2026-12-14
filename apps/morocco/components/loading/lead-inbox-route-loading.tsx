"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

import { LeadInboxSkeleton } from "@/components/loading/lead-skeletons";
import { resolveLeadRouteSelection } from "@/domain/lead-display";

export function LeadInboxRouteLoading({ company = false }: { company?: boolean }) {
  return (
    <Suspense fallback={<LeadInboxSkeleton company={company} />}>
      <LeadInboxLoadingView company={company} />
    </Suspense>
  );
}

function LeadInboxLoadingView({ company }: { company: boolean }) {
  const search = useSearchParams();
  const selection = resolveLeadRouteSelection({
    view: search.get("view") ?? undefined,
    status: search.get("status") ?? undefined,
  });
  return <LeadInboxSkeleton company={company} pipeline={selection.view === "pipeline"} singleStage={selection.statusFilter !== "all"} />;
}
