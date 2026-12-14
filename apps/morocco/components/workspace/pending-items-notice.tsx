"use client";

import { useQuery } from "convex/react";
import { Clock } from "lucide-react";
import { useTranslations } from "next-intl";

import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useAuthTransition } from "@/components/auth/auth-transition";
import { api } from "@/convex/_generated/api";
import { providerEditorHref, providerWorkspacePaths } from "@/domain/account-navigation";
import { Link } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { pathnames } from "@/routing/pathnames";

/**
 * "Waiting for you" panel at the top of every account page (S2): open Claims,
 * open Verification requests and listings sent back with requested changes.
 * Renders nothing while loading or when nothing is pending.
 */
export function PendingItemsNotice() {
  const t = useTranslations("workspacePending");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const subscribe = shouldSubscribeToPrivateQuery({ isAuthenticated, isAuthLoading: isLoading, isSigningOut });
  const pending = useQuery(api.workspace.pending.getMyPendingItems, subscribe ? {} : "skip");
  if (!pending) return null;
  const { claims, verifications, changesRequested, affiliations } = pending;
  if (claims.length + verifications.length + changesRequested.length + affiliations.length === 0) return null;

  return (
    <section
      aria-labelledby="workspace-pending-title"
      className="mb-4 rounded-2xl border border-[#c98a1a40] bg-[#fff9ec] px-4 py-3 text-sm text-[#4a3a12]"
      data-testid="workspace-pending"
    >
      <h2 className="flex items-center gap-2 font-semibold" id="workspace-pending-title">
        <Clock aria-hidden="true" size={16} />
        {t("title")}
      </h2>
      <ul className="mt-2 grid gap-1.5">
        {changesRequested.map((item) => (
          <li key={`changes-${item.kind}-${item.slug}`}>
            <Link className="font-semibold underline underline-offset-2" href={providerWorkspacePaths[item.kind](item.slug)}>
              {t("changesRequested", { name: item.name })}
            </Link>
          </li>
        ))}
        {affiliations.map((item, index) => (
          <li key={`affiliation-${item.kind}-${item.slug}-${item.counterpartName}-${index}`}>
            <Link
              className="font-semibold underline underline-offset-2"
              href={providerEditorHref(item.kind, item.slug, "affiliations")}
            >
              {t("affiliationRequest", { name: item.name, counterpart: item.counterpartName })}
            </Link>
          </li>
        ))}
        {claims.map((item) => (
          <li key={`claim-${item.kind}-${item.slug}`}>
            <Link className="underline underline-offset-2" href={pathnames.workspaceClaims}>
              {t(item.status === "needs_more_information" ? "claimNeedsInformation" : "claimInReview", { name: item.name })}
            </Link>
          </li>
        ))}
        {verifications.map((item) => (
          <li key={`verification-${item.kind}-${item.slug}`}>
            <Link
              className="underline underline-offset-2"
              href={{ pathname: providerWorkspacePaths[item.kind](item.slug), query: { section: "verification" } }}
            >
              {t(item.status === "needs_more_information" ? "verificationNeedsInformation" : "verificationInReview", { name: item.name })}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
