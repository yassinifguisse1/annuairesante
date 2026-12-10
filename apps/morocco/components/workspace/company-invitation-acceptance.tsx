"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { AccountSuspendedNotice } from "@/components/auth/account-suspended-notice";
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { Link } from "@/i18n/navigation";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

function subscribeToInvitationHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

function getInvitationHash() {
  const token = window.location.hash.slice(1);
  return /^[a-f0-9]{64}$/.test(token) ? token : "";
}

export function CompanyInvitationAcceptance() {
  const t = useTranslations("companyInvitation");
  const configured = useIsConvexConfigured();
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <Card>
        <CardContent className="grid gap-4">
          <h1 className="text-xl font-semibold">{t("acceptTitle")}</h1>
          {configured ? <InvitationAcceptanceForm /> : <p>{t("deliveryUnavailable")}</p>}
        </CardContent>
      </Card>
    </main>
  );
}

function InvitationAcceptanceForm() {
  const t = useTranslations("companyInvitation");
  const roleLabel = useTranslations("provider.role");
  const token = useSyncExternalStore<string | null>(subscribeToInvitationHash, getInvitationHash, () => null);
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signOut } = useAuthActions();
  const currentUser = useQuery(api.users.queries.getCurrentUser, isAuthenticated && token ? {} : "skip");
  const suspended = currentUser?.status === "suspended";
  const details = useQuery(api.companies.invitations.getForRecipient, token && currentUser && !suspended ? { token } : "skip");
  const accept = useMutation(api.companies.invitations.accept);
  const [joinedPath, setJoinedPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function acceptInvitation() {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      const { companySlug, role } = await accept({ token });
      window.history.replaceState(window.history.state, "", window.location.pathname);
      setJoinedPath(role === "sales" ? pathnames.workspaceCompanyLeads(companySlug)
        : role === "manager" ? pathnames.workspaceCompany(companySlug) : pathnames.workspaceHome);
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      setError(t(code === "INVITATION_MEMBER_EXISTS" ? "alreadyMember"
        : code === "ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP" ? "adminAccount"
        : code === "COMPANY_MEMBER_LIMIT" ? "teamLimit"
          : code === "INVITATION_UNAVAILABLE" ? "unavailable" : "operationError"));
    } finally {
      setBusy(false);
    }
  }

  async function switchAccount() {
    setError(null);
    setBusy(true);
    try {
      await signOut();
    } catch {
      setError(t("operationError"));
    } finally {
      setBusy(false);
    }
  }

  if (joinedPath !== null) {
    return (
      <>
        <p role="status">{t("joined")}</p>
        <Link className={secondaryButtonClassName} href={joinedPath}>{t("openWorkspace")}</Link>
      </>
    );
  }
  if (token === null || isLoading) return <p role="status">{t("loading")}</p>;
  if (!token) return <p>{t("unavailable")}</p>;
  if (!isAuthenticated) {
    return (
      <>
        <p className="text-sm text-[#50676b]">{t("signInExplanation")}</p>
        <EmailCodeForm />
      </>
    );
  }
  if (suspended) return <AccountSuspendedNotice />;
  if (details === undefined) return <p role="status">{t("loading")}</p>;
  return (
    <>
      {details.status === "ready" ? (
        <>
          <p>{t("invitedAs", { company: details.companyName, role: roleLabel(details.role) })}</p>
          <Button disabled={busy} onClick={() => void acceptInvitation()} type="button">{t("accept")}</Button>
        </>
      ) : (
        <p>{t(details.status === "email_required" ? "signInExplanation" : "unavailable")}</p>
      )}
      {error && <p className="text-sm text-[#942529]" role="alert">{error}</p>}
      <Button disabled={busy} onClick={() => void switchAccount()} type="button" variant="outline">{t("switchAccount")}</Button>
    </>
  );
}
