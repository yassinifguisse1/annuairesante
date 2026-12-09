"use client";

import { useQuery } from "convex/react";
import { useTranslations } from "next-intl";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { AccountSettingsHeader, PersonalAccountSettings } from "@/components/workspace/account-settings";
import { api } from "@/convex/_generated/api";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";

/** Personal account settings inside the Administrative Workspace. */
export function AdminAccountSettings() {
  const t = useTranslations("account");
  const provider = useTranslations("provider");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut }) ? {} : "skip",
  );

  return (
    <div className="grid w-full min-w-0 gap-5 sm:gap-6">
      <AccountSettingsHeader description={t("description")} />
      {currentUser ? (
        <PersonalAccountSettings currentUser={currentUser} />
      ) : (
        <p className="text-sm text-[#50676b]" role="status">{provider("loading")}</p>
      )}
    </div>
  );
}
