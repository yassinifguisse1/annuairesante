"use client";

import { CompanyMembersError } from "@/components/workspace/company-members-page";

export default function CompanyMembersRouteError({
  reset,
}: {
  reset: () => void;
}) {
  return <CompanyMembersError reset={reset} />;
}
