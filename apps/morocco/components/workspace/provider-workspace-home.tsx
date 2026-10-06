"use client";

import { AccountDashboard } from "@/components/workspace/account-dashboard";
import {
  AccountWorkspaceShell,
  useAccountWorkspace,
} from "@/components/workspace/account-workspace-shell";

export function ProviderWorkspaceHome() {
  return (
    <AccountWorkspaceShell>
      <AccountOverview />
    </AccountWorkspaceShell>
  );
}

function AccountOverview() {
  const { currentUser, activities, accountContext } = useAccountWorkspace();
  return (
    <AccountDashboard
      accountContext={accountContext}
      activities={activities}
      currentUser={currentUser}
    />
  );
}
