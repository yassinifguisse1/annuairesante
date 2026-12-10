"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";

import { AccountSuspendedNotice } from "@/components/auth/account-suspended-notice";
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { InvitationDetailsSkeleton } from "@/components/loading/invitation-skeleton";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { secondaryButtonClassName } from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import { Link } from "@/i18n/navigation";
import { type InvitationLinkKind, parseInvitationFragment } from "@/lib/invitation-link";
import { getConvexErrorCode } from "@/lib/provider-errors";
import { pathnames } from "@/routing/pathnames";

function subscribeToInvitationHash(callback: () => void) {
  window.addEventListener("hashchange", callback);
  return () => window.removeEventListener("hashchange", callback);
}

/** The raw fragment; parsed separately so the snapshot stays a stable string. */
function getInvitationHash() {
  return window.location.hash;
}

/**
 * Accepts a Company Invitation or a Professional Invitation. The secret token
 * stays in the URL fragment; a kind prefix there selects which one to look up.
 */
export function CompanyInvitationAcceptance() {
  const t = useTranslations("companyInvitation");
  const pt = useTranslations("professionalInvitation");
  const configured = useIsConvexConfigured();
  const hash = useSyncExternalStore<string | null>(subscribeToInvitationHash, getInvitationHash, () => null);
  const invitation = hash === null ? null : parseInvitationFragment(hash);
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <Card>
        <CardContent className="grid gap-4">
          <h1 className="text-xl font-semibold">{invitation?.kind === "professional" ? pt("acceptTitle") : t("acceptTitle")}</h1>
          {configured
            ? <InvitationAcceptanceForm kind={invitation?.kind ?? "company"} token={hash === null ? null : invitation?.token ?? ""} />
            : <p>{t("deliveryUnavailable")}</p>}
        </CardContent>
      </Card>
    </main>
  );
}

function InvitationAcceptanceForm({ kind, token }: { kind: InvitationLinkKind; token: string | null }) {
  const t = useTranslations("companyInvitation");
  const pt = useTranslations("professionalInvitation");
  const roleLabel = useTranslations("provider.role");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signOut } = useAuthActions();
  const currentUser = useQuery(api.users.queries.getCurrentUser, isAuthenticated && token ? {} : "skip");
  const suspended = currentUser?.status === "suspended";
  const ready = token && currentUser && !suspended;
  const companyDetails = useQuery(api.companies.invitations.getForRecipient, ready && kind === "company" ? { token } : "skip");
  const professionalDetails = useQuery(api.professionals.invitations.getForRecipient, ready && kind === "professional" ? { token } : "skip");
  const details = kind === "company" ? companyDetails : professionalDetails;
  const acceptCompany = useMutation(api.companies.invitations.accept);
  const acceptProfessional = useMutation(api.professionals.invitations.accept);
  const [joinedPath, setJoinedPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function acceptInvitation() {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "professional") {
        const { professionalSlug } = await acceptProfessional({ token });
        window.history.replaceState(window.history.state, "", window.location.pathname);
        setJoinedPath(pathnames.workspaceProfessional(professionalSlug));
      } else {
        const { companySlug, role } = await acceptCompany({ token });
        window.history.replaceState(window.history.state, "", window.location.pathname);
        setJoinedPath(role === "sales" ? pathnames.workspaceCompanyLeads(companySlug)
          : role === "manager" ? pathnames.workspaceCompany(companySlug) : pathnames.workspaceHome);
      }
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const listingKey = code === "INVITATION_MEMBER_EXISTS" ? "alreadyMember"
        : code === "ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP" ? "adminAccount"
        : code === "COMPANY_MEMBER_LIMIT" || code === "PROFESSIONAL_MEMBER_LIMIT" ? "teamLimit" : null;
      setError(listingKey !== null ? (kind === "professional" ? pt(listingKey) : t(listingKey))
        : code === "INVITATION_UNAVAILABLE" ? (kind === "professional" ? pt("unavailable") : t("unavailable"))
          : t("operationError"));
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
        <p role="status">{kind === "professional" ? pt("joined") : t("joined")}</p>
        <Link className={secondaryButtonClassName} href={joinedPath}>{t("openWorkspace")}</Link>
      </>
    );
  }
  if (token === null || isLoading) return <InvitationDetailsSkeleton />;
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
  if (details === undefined) return <InvitationDetailsSkeleton />;
  return (
    <>
      {details.status === "ready" ? (
        <>
          <p>{"professionalName" in details
            ? pt("invitedAs", { professional: details.professionalName, role: roleLabel(details.role) })
            : t("invitedAs", { company: details.companyName, role: roleLabel(details.role) })}</p>
          <Button disabled={busy} onClick={() => void acceptInvitation()} type="button">{t("accept")}</Button>
        </>
      ) : (
        <p>{details.status === "email_required" ? t("signInExplanation")
          : kind === "professional" ? pt("unavailable") : t("unavailable")}</p>
      )}
      {error && <p className="text-sm text-[#942529]" role="alert">{error}</p>}
      <Button disabled={busy} onClick={() => void switchAccount()} type="button" variant="outline">{t("switchAccount")}</Button>
    </>
  );
}
