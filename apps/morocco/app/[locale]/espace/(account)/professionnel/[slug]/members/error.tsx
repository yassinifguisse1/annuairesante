"use client";

import { ProfessionalTeamError } from "@/components/workspace/professional-team-page";

export default function ProfessionalTeamRouteError({ reset }: { reset: () => void }) {
  return <ProfessionalTeamError reset={reset} />;
}
