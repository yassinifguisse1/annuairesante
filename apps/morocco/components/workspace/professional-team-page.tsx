"use client";

import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useId } from "react";

import { CompanyMembersSkeleton } from "@/components/loading/account-skeletons";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardTitle } from "@/components/ui/card";
import { DashboardHeading } from "@/components/workspace/dashboard-section";
import { ProfessionalInvitations } from "@/components/workspace/professional-invitations";
import { RequireAuth } from "@/components/workspace/require-auth";
import { LeaveTeamButton, RemoveTeamMemberButton } from "@/components/workspace/team-membership-actions";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { useRouter } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

type Team = NonNullable<FunctionReturnType<typeof api.professionals.team.getProfessionalTeam>>;
type Member = Team["members"][number];

export function ProfessionalTeamPage({ slug }: { slug: string }) {
  return (
    <RequireAuth loading={<CompanyMembersSkeleton />}>
      <ProfessionalTeamPageContent slug={slug} />
    </RequireAuth>
  );
}

function ProfessionalTeamPageContent({ slug }: { slug: string }) {
  const t = useTranslations("provider.companyTeam");
  const pt = useTranslations("provider.professionalTeam");
  const locale = useLocale();
  const team = useQuery(api.professionals.team.getProfessionalTeam, { slug });
  const leave = useMutation(api.professionals.team.leaveProfessional);
  const router = useRouter();

  if (team === undefined) return <CompanyMembersSkeleton />;
  if (team === null) {
    return (
      <Card>
        <CardContent>
          <h1 className="text-xl font-semibold">{t("accessDeniedTitle")}</h1>
          <CardDescription className="mt-2">{pt("accessDeniedDescription")}</CardDescription>
        </CardContent>
      </Card>
    );
  }

  const members = [...team.members].sort((left, right) => left.displayName.localeCompare(right.displayName, locale));
  return (
    <div className="grid min-w-0 gap-5">
      <DashboardHeading title={t("title")} type={team.displayName} />
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <CardDescription>{pt("description")}</CardDescription>
        {!team.canManage && <span className="rounded-full bg-[#edf5f1] px-3 py-1 text-xs font-semibold text-[#35645b]">{t("readOnly")}</span>}
        <div className="ms-auto">
          {team.canLeave ? (
            <LeaveTeamButton listingName={team.displayName} onConfirm={async () => {
              await leave({ professionalId: team.professionalId });
              router.replace(pathnames.workspaceHome);
            }} />
          ) : (
            <p className="text-xs text-[#50676b]">{pt("soleOwnerCannotLeave")}</p>
          )}
        </div>
      </div>
      {team.canManage && <ProfessionalInvitations key={team.professionalId} professionalId={team.professionalId} />}
      <Card className="overflow-hidden">
        {members.length === 0 ? (
          <CardContent><CardDescription>{t("emptyTitle")}</CardDescription></CardContent>
        ) : (
          <ul aria-label={t("title")} className="divide-y divide-[#dce6e3]" role="list">
            {members.map((member) => (
              <ProfessionalMemberRow
                canRemove={team.canManage && member.membershipId !== team.viewerMembershipId}
                key={member.membershipId}
                member={member}
                professionalId={team.professionalId}
              />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function ProfessionalMemberRow({ canRemove, member, professionalId }: {
  canRemove: boolean;
  member: Member;
  professionalId: Id<"professionals">;
}) {
  const t = useTranslations("provider.companyTeam");
  const roleLabel = useTranslations("provider.role");
  const remove = useMutation(api.professionals.team.removeProfessionalTeamMember);
  const nameId = useId();
  return (
    <li aria-labelledby={nameId} className="flex min-w-0 flex-wrap items-start gap-3 px-4 py-4 sm:px-5" role="listitem">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf5f1] text-[#09645f]">
        <UserRound aria-hidden="true" size={18} />
      </span>
      <div className="grid min-w-0 flex-1 gap-1">
        <CardTitle className="wrap-anywhere" id={nameId}><bdi>{member.displayName}</bdi></CardTitle>
        {member.email && <p className="text-sm wrap-anywhere text-[#29464b]"><span className="sr-only">{t("email")}: </span><bdi dir="ltr">{member.email}</bdi></p>}
        <p className="text-sm text-[#50676b]"><span className="font-semibold">{t("role")}:</span> {roleLabel(member.role)}</p>
      </div>
      {canRemove && (
        <RemoveTeamMemberButton memberName={member.displayName} onConfirm={() => remove({
          professionalId, membershipId: member.membershipId, expectedUpdatedAt: member.updatedAt,
        })} />
      )}
    </li>
  );
}

export function ProfessionalTeamError({ reset }: { reset: () => void }) {
  const t = useTranslations("provider.companyTeam");
  return (
    <Card role="alert">
      <CardContent>
        <h1 className="text-xl font-semibold">{t("errorTitle")}</h1>
        <Button className="mt-4" onClick={reset} type="button" variant="outline">{t("tryAgain")}</Button>
      </CardContent>
    </Card>
  );
}
