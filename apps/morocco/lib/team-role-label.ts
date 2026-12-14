"use client";

import { useTranslations } from "next-intl";

import type {
  CompanyMemberRole,
  ProfessionalMemberRole,
} from "@/domain/provider-team-permissions";

type TeamRole = {
  role: ProfessionalMemberRole | CompanyMemberRole;
  /** Set when a Company member or invitation uses a Custom Company Role. */
  customRoleName?: string | undefined;
};

/** The role to show for a membership or invitation: the custom name, else the built-in label. */
export function useTeamRoleLabel() {
  const t = useTranslations("provider.role");
  return ({ role, customRoleName }: TeamRole) =>
    // First-strong isolate: a custom name may run against the page direction.
    customRoleName === undefined ? t(role) : `⁨${customRoleName}⁩`;
}
