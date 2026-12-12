"use client";

import { useAuthActions } from "@convex-dev/auth/react";
import { useMutation, useQuery } from "convex/react";
import { useTranslations } from "next-intl";
import { type FormEvent, useId, useState, useSyncExternalStore } from "react";

import { AccountSuspendedNotice } from "@/components/auth/account-suspended-notice";
import { EmailCodeForm } from "@/components/auth/email-code-form";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { InvitationDetailsSkeleton } from "@/components/loading/invitation-skeleton";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { PermissionChipList } from "@/components/workspace/provider-team-controls";
import {
  fieldClassName,
  secondaryButtonClassName,
} from "@/components/workspace/workspace-styles";
import { api } from "@/convex/_generated/api";
import {
  canAccessCompanyCrm,
  canAccessCompanyWorkspace,
  canAccessProfessionalWorkspace,
  canManageProfessionalLeads,
  canViewCompanyTeam,
  canViewProfessionalTeam,
} from "@/domain/provider-team-permissions";
import { Link } from "@/i18n/navigation";
import { passwordProviderId } from "@/lib/email-code";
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
  const hash = useSyncExternalStore<string | null>(
    subscribeToInvitationHash,
    getInvitationHash,
    () => null,
  );
  const invitation = hash === null ? null : parseInvitationFragment(hash);
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-10 sm:py-16">
      <Card>
        <CardContent className="grid gap-4">
          <h1 className="text-xl font-semibold">
            {invitation?.kind === "professional"
              ? pt("acceptTitle")
              : t("acceptTitle")}
          </h1>
          {configured ? (
            <InvitationAcceptanceForm
              kind={invitation?.kind ?? "company"}
              token={hash === null ? null : invitation?.token ?? ""}
            />
          ) : (
            <p>{t("deliveryUnavailable")}</p>
          )}
        </CardContent>
      </Card>
    </main>
  );
}

function InvitationPasswordSignInForm() {
  const t = useTranslations("companyInvitation");
  const authT = useTranslations("auth");
  const { signIn } = useAuthActions();
  const id = useId();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await signIn(passwordProviderId, {
        email: email.trim().toLowerCase(),
        password,
        flow: "signIn",
      });
    } catch {
      setError(authT("authError"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="grid gap-4" onSubmit={submit}>
      <div className="grid gap-1.5">
        <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-email`}>
          {t("email")}
        </label>
        <input
          autoComplete="email"
          className={fieldClassName}
          dir="ltr"
          disabled={busy}
          id={`${id}-email`}
          maxLength={254}
          onChange={(event) => setEmail(event.currentTarget.value)}
          required
          type="email"
          value={email}
        />
      </div>
      <div className="grid gap-1.5">
        <label className="text-sm font-semibold text-[#29464b]" htmlFor={`${id}-password`}>
          {authT("password")}
        </label>
        <input
          autoComplete="current-password"
          className={fieldClassName}
          disabled={busy}
          id={`${id}-password`}
          maxLength={128}
          onChange={(event) => setPassword(event.currentTarget.value)}
          required
          type="password"
          value={password}
        />
      </div>
      {error && (
        <p className="text-sm text-[#942529]" role="alert">
          {error}
        </p>
      )}
      <Button disabled={busy} type="submit">
        {authT("signIn")}
      </Button>
    </form>
  );
}

function InvitationAcceptanceForm({
  kind,
  token,
}: {
  kind: InvitationLinkKind;
  token: string | null;
}) {
  const t = useTranslations("companyInvitation");
  const pt = useTranslations("professionalInvitation");
  const permT = useTranslations("provider.permissions");
  const roleLabel = useTranslations("provider.role");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signOut } = useAuthActions();
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    isAuthenticated && token ? {} : "skip",
  );
  const suspended = currentUser?.status === "suspended";
  const ready = token && currentUser && !suspended;
  const companyDetails = useQuery(
    api.companies.invitations.getForRecipient,
    ready && kind === "company" ? { token } : "skip",
  );
  const professionalDetails = useQuery(
    api.professionals.invitations.getForRecipient,
    ready && kind === "professional" ? { token } : "skip",
  );
  const details = kind === "company" ? companyDetails : professionalDetails;
  const acceptCompany = useMutation(api.companies.invitations.accept);
  const acceptProfessional = useMutation(api.professionals.invitations.accept);
  const [authMode, setAuthMode] = useState<"emailCode" | "password">("emailCode");
  const [joinedPath, setJoinedPath] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function acceptInvitation() {
    if (!token || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (kind === "professional") {
        const { professionalSlug, role, permissions } = await acceptProfessional({
          token,
        });
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname,
        );
        const access = { role, permissions };
        setJoinedPath(
          canAccessProfessionalWorkspace(access)
            ? pathnames.workspaceProfessional(professionalSlug)
            : canManageProfessionalLeads(access)
              ? pathnames.workspaceProfessionalLeads(professionalSlug)
              : canViewProfessionalTeam(access)
                ? pathnames.workspaceProfessionalMembers(professionalSlug)
                : pathnames.workspaceHome,
        );
      } else {
        const { companySlug, role, permissions } = await acceptCompany({ token });
        window.history.replaceState(
          window.history.state,
          "",
          window.location.pathname,
        );
        const access = { role, permissions };
        setJoinedPath(
          canAccessCompanyWorkspace(access)
            ? pathnames.workspaceCompany(companySlug)
            : canAccessCompanyCrm(access)
              ? pathnames.workspaceCompanyLeads(companySlug)
              : canViewCompanyTeam(access)
                ? pathnames.workspaceCompanyMembers(companySlug)
                : pathnames.workspaceHome,
        );
      }
    } catch (failure) {
      const code = getConvexErrorCode(failure);
      const listingKey =
        code === "INVITATION_MEMBER_EXISTS"
          ? "alreadyMember"
          : code === "ADMIN_ACCOUNT_CANNOT_HOLD_MEMBERSHIP"
            ? "adminAccount"
            : code === "COMPANY_MEMBER_LIMIT" ||
                code === "PROFESSIONAL_MEMBER_LIMIT"
              ? "teamLimit"
              : null;
      setError(
        listingKey !== null
          ? kind === "professional"
            ? pt(listingKey)
            : t(listingKey)
          : code === "INVITATION_UNAVAILABLE"
            ? kind === "professional"
              ? pt("unavailable")
              : t("unavailable")
            : t("operationError"),
      );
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
        <p role="status">
          {kind === "professional" ? pt("joined") : t("joined")}
        </p>
        <Link className={secondaryButtonClassName} href={joinedPath}>
          {t("openWorkspace")}
        </Link>
      </>
    );
  }
  if (token === null || isLoading) return <InvitationDetailsSkeleton />;
  if (!token) return <p>{t("unavailable")}</p>;
  if (!isAuthenticated) {
    return (
      <>
        <p className="text-sm text-[#50676b]">{t("signInExplanation")}</p>
        {authMode === "emailCode" ? (
          <EmailCodeForm />
        ) : (
          <InvitationPasswordSignInForm />
        )}
        <Button
          className="justify-self-start"
          onClick={() =>
            setAuthMode((mode) =>
              mode === "emailCode" ? "password" : "emailCode",
            )
          }
          type="button"
          variant="ghost"
        >
          {t(authMode === "emailCode" ? "usePassword" : "useEmailCode")}
        </Button>
      </>
    );
  }
  if (suspended) return <AccountSuspendedNotice />;
  if (details === undefined) return <InvitationDetailsSkeleton />;
  return (
    <>
      {details.status === "ready" ? (
        <div className="grid gap-4">
          <p>
            {"professionalName" in details
              ? pt("invitedAs", {
                  professional: details.professionalName,
                  role: roleLabel(details.role),
                })
              : t("invitedAs", {
                  company: details.companyName,
                  role: roleLabel(details.role),
                })}
          </p>
          <div className="grid gap-1.5 rounded-xl border border-[#dce6e3] bg-[#f7faf9] p-3.5">
            <p className="text-xs font-semibold text-[#50676b]">
              {permT("grantedHeading")}
            </p>
            <PermissionChipList permissions={details.permissions} />
          </div>
          <Button
            disabled={busy}
            onClick={() => void acceptInvitation()}
            type="button"
          >
            {t("accept")}
          </Button>
        </div>
      ) : (
        <p>
          {details.status === "email_required"
            ? t("signInExplanation")
            : kind === "professional"
              ? pt("unavailable")
              : t("unavailable")}
        </p>
      )}
      {error && (
        <p className="text-sm text-[#942529]" role="alert">
          {error}
        </p>
      )}
      <Button
        disabled={busy}
        onClick={() => void switchAccount()}
        type="button"
        variant="outline"
      >
        {t("switchAccount")}
      </Button>
    </>
  );
}
