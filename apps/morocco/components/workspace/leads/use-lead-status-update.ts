import { useMutation } from "convex/react";
import { useTranslations } from "next-intl";

import { api } from "@/convex/_generated/api";
import type { LeadDto, LeadProviderRef, LeadStatus } from "@/convex/leads/validators";
import { getConvexErrorCode } from "@/lib/provider-errors";

const statusErrorKeys = {
  LEAD_STATUS_CHANGED: "statusChangedElsewhere",
  LEAD_NOT_FOUND: "notFoundDescription",
  FORBIDDEN: "accessDeniedDescription",
  COUNTRY_USER_INACTIVE: "accessDeniedDescription",
} as const;

export function useLeadStatusUpdate(provider: LeadProviderRef) {
  const t = useTranslations("leadsInbox");
  const updateStatus = useMutation(api.leads.mutations.updateLeadStatus);

  return async (lead: Pick<LeadDto, "id" | "status">, status: LeadStatus) => {
    try {
      await updateStatus({ provider, leadId: lead.id, status, expectedStatus: lead.status });
      return null;
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const key = code && Object.hasOwn(statusErrorKeys, code)
        ? statusErrorKeys[code as keyof typeof statusErrorKeys]
        : "statusSaveError";
      return t(key);
    }
  };
}
