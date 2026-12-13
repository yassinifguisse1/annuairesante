"use client";

import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LeaveTeamButton } from "@/components/workspace/team-membership-actions";
import { api } from "@/convex/_generated/api";
import { useTeamRoleLabel } from "@/lib/team-role-label";

/**
 * Every Professional and Company membership of the signed-in account, each with
 * a confirmed "leave" action. This is the only leave entry point for Company
 * Members (Sales, Staff) who cannot open the Team page.
 */
export function MyProviderMemberships() {
  const t = useTranslations("provider.companyTeam");
  const provider = useTranslations("provider");
  const roleLabel = useTeamRoleLabel();
  const activities = useQuery(api.workspace.queries.getMyProviderActivities, {});
  const leaveCompany = useMutation(api.companies.team.leaveCompany);
  const leaveProfessional = useMutation(api.professionals.team.leaveProfessional);
  const titleId = useId();

  if (activities === undefined || activities.length === 0) return null;
  return (
    <Card aria-labelledby={titleId} className="max-w-5xl" role="region">
      <CardHeader className="sm:px-6 sm:pt-6">
        <CardTitle className="text-lg" id={titleId}>{t("myMemberships")}</CardTitle>
        <CardDescription>{t("myMembershipsDescription")}</CardDescription>
      </CardHeader>
      <CardContent className="sm:px-6">
        <ul className="divide-y divide-[#dce6e3]">
          {activities.map((activity) => (
            <li className="flex flex-wrap items-center justify-between gap-3 py-3" key={activity.membershipId}>
              <div className="min-w-0 text-sm">
                <p className="wrap-anywhere font-semibold"><bdi>{activity.displayName}</bdi></p>
                <p className="text-[#50676b]">
                  {provider(activity.type === "professional" ? "typeProfessional" : "typeCompany")} · {roleLabel(activity)}
                </p>
              </div>
              <LeaveTeamButton listingName={activity.displayName} onConfirm={() => activity.type === "professional"
                ? leaveProfessional({ professionalId: activity.professionalId })
                : leaveCompany({ companyId: activity.companyId })} />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
