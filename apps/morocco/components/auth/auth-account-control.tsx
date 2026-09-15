"use client";

import { useQuery } from "convex/react";
import { ChevronDown, LoaderCircle, LogOut } from "lucide-react";
import { useTranslations } from "next-intl";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { api } from "@/convex/_generated/api";
import { deriveAccountNavigationVisibility } from "@/domain/account-activity";
import { Link } from "@/i18n/navigation";
import { useHydrated } from "@/lib/use-hydrated";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { pathnames } from "@/routing/pathnames";

const controlClassName =
  "inline-flex min-h-11 min-w-0 items-center justify-center rounded-full border border-[#142d321c] px-3.5 text-center text-[0.81rem] font-bold text-[#29464b] no-underline transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]";

function ConfiguredAuthAccountControl({
  layout,
}: {
  layout: "dropdown" | "stack";
}) {
  const t = useTranslations("auth");
  const nav = useTranslations("navigation");
  const hydrated = useHydrated();
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();
  const shouldLoadPrivateAccountData = shouldSubscribeToPrivateQuery({
    isAuthenticated,
    isAuthLoading: isLoading,
    isSigningOut,
  });
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    shouldLoadPrivateAccountData ? {} : "skip",
  );
  const accountContext = useQuery(
    api.workspace.queries.getMyAccountContext,
    shouldLoadPrivateAccountData && currentUser ? {} : "skip",
  );
  const visibility = deriveAccountNavigationVisibility(
    accountContext?.hasAdminAccess ?? false,
  );
  const stacked = layout === "stack";

  if (!hydrated || isLoading || !isAuthenticated) {
    return (
      <Link
        aria-busy={!hydrated || isLoading || undefined}
        className={`${controlClassName}${stacked ? " w-full" : ""}`}
        href="/connexion"
      >
        {t("signIn")}
      </Link>
    );
  }

  return (
    <details
      className={`group/account relative min-w-0${stacked ? " w-full" : ""}`}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        aria-busy={
          currentUser === undefined ||
          currentUser === null ||
          accountContext === undefined ||
          undefined
        }
        className={`${controlClassName} cursor-pointer list-none gap-1.5 [&::-webkit-details-marker]:hidden${stacked ? " w-full" : ""}`}
      >
        {nav("accountMenu")}
        <ChevronDown
          aria-hidden="true"
          className="shrink-0 transition-transform group-open/account:rotate-180 motion-reduce:transition-none"
          size={15}
          strokeWidth={2}
        />
      </summary>
      <nav
        aria-label={nav("accountNavigation")}
        className={
          stacked
            ? "mt-1 grid w-full gap-1 rounded-2xl border border-[#142d321c] bg-[#fcfcfa] p-2"
            : "absolute top-[calc(100%+0.55rem)] z-20 grid min-w-[13.5rem] max-w-[calc(100vw-2rem)] gap-1 rounded-2xl border border-[#142d321c] bg-white p-2 shadow-[0_18px_45px_rgba(35,65,67,0.14)] inset-inline-end-0"
        }
      >
        <Link
          className="min-h-10 rounded-xl px-3 py-2.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={pathnames.workspaceHome}
        >
          {nav("myWorkspace")}
        </Link>
        <Link
          className="min-h-10 rounded-xl px-3 py-2.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
          href={pathnames.workspaceAccount}
        >
          {nav("accountSettings")}
        </Link>
        {visibility.showAdministration ? (
          <Link
            className="min-h-10 rounded-xl px-3 py-2.5 text-sm font-bold text-[#29464b] no-underline transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
            href={pathnames.workspace.admin}
          >
            {nav("administration")}
          </Link>
        ) : null}
        <button
          aria-busy={isSigningOut || undefined}
          className="flex min-h-10 w-full items-center gap-2 rounded-xl px-3 py-2.5 text-start text-sm font-bold text-[#29464b] transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875] disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isSigningOut}
          onClick={(event) => {
            // Close the account dropdown immediately so no stale menu remains
            // visible while the session is destroyed.
            event.currentTarget.closest("details")?.removeAttribute("open");
            void signOut();
          }}
          type="button"
        >
          {isSigningOut ? (
            <LoaderCircle
              aria-hidden="true"
              className="animate-spin motion-reduce:animate-none"
              size={15}
              strokeWidth={2}
            />
          ) : (
            <LogOut aria-hidden="true" size={15} strokeWidth={2} />
          )}
          {isSigningOut ? t("signingOut") : nav("signOut")}
        </button>
      </nav>
    </details>
  );
}

export function AuthAccountControl({
  layout = "dropdown",
}: {
  layout?: "dropdown" | "stack";
}) {
  const isConfigured = useIsConvexConfigured();
  const t = useTranslations("auth");

  if (!isConfigured) {
    return (
      <Link
        className={`${controlClassName}${layout === "stack" ? " w-full" : ""}`}
        href="/connexion"
      >
        {t("signIn")}
      </Link>
    );
  }

  return <ConfiguredAuthAccountControl layout={layout} />;
}
