"use client";

import { useQuery } from "convex/react";

import { AccountDashboard } from "@/components/workspace/account-dashboard";
import { useAccountWorkspace } from "@/components/workspace/account-workspace-shell";
import { api } from "@/convex/_generated/api";

export function ProviderWorkspaceHome() {
  return <AccountOverview />;
}

function AccountOverview() {
  const { currentUser, activities, accountContext } = useAccountWorkspace();
  const claims = useQuery(api.claims.queries.getMyClaims, {});
  return (
    <AccountDashboard
      accountContext={accountContext}
      activities={activities}
      claims={claims}
      currentUser={currentUser}
    />
  );
}
