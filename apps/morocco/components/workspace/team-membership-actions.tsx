"use client";

import { useTranslations } from "next-intl";

import { ApprovalDialog } from "@/components/ui/approval-dialog";
import { getConvexErrorCode } from "@/lib/provider-errors";

const lastOwnerCodes = new Set(["LAST_COMPANY_OWNER_REQUIRED", "LAST_PROFESSIONAL_OWNER"]);
const changedCodes = new Set(["COMPANY_TEAM_MEMBER_CHANGED", "PROFESSIONAL_TEAM_MEMBER_CHANGED"]);
const ownerRequiredCodes = new Set(["COMPANY_OWNER_REQUIRED", "PROFESSIONAL_OWNER_REQUIRED"]);

function useTeamErrorMessage() {
  const t = useTranslations("provider.companyTeam");
  return (error: unknown) => {
    const code = getConvexErrorCode(error) ?? "";
    if (lastOwnerCodes.has(code)) return t("lastOwner");
    if (changedCodes.has(code)) return t("changed");
    if (ownerRequiredCodes.has(code)) return t("ownerRequired");
    return t("membershipActionError");
  };
}

/** Owner action: remove one member from a Company Team or Professional listing, after confirmation. */
export function RemoveTeamMemberButton({ memberName, onConfirm }: {
  memberName: string;
  onConfirm: () => Promise<unknown>;
}) {
  const t = useTranslations("provider.companyTeam");
  const getErrorMessage = useTeamErrorMessage();
  return (
    <ApprovalDialog
      cancelLabel={t("cancel")}
      confirmLabel={t("removeConfirm")}
      description={t("removeDescription", { name: memberName })}
      destructive
      getErrorMessage={getErrorMessage}
      onConfirm={async () => { await onConfirm(); }}
      pendingLabel={t("removing")}
      title={t("removeTitle", { name: memberName })}
      triggerAriaLabel={t("removeMember", { name: memberName })}
      triggerLabel={t("remove")}
    />
  );
}

/** Member action: leave a Company Team or Professional listing, after confirmation. */
export function LeaveTeamButton({ listingName, onConfirm }: {
  listingName: string;
  onConfirm: () => Promise<unknown>;
}) {
  const t = useTranslations("provider.companyTeam");
  const getErrorMessage = useTeamErrorMessage();
  return (
    <ApprovalDialog
      cancelLabel={t("cancel")}
      confirmLabel={t("leaveConfirm")}
      description={t("leaveDescription", { listing: listingName })}
      destructive
      getErrorMessage={getErrorMessage}
      onConfirm={async () => { await onConfirm(); }}
      pendingLabel={t("leaving")}
      title={t("leaveTitle", { listing: listingName })}
      triggerAriaLabel={t("leaveListing", { listing: listingName })}
      triggerLabel={t("leave")}
    />
  );
}
