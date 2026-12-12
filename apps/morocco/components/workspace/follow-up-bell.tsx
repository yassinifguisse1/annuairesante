"use client";

import { useQuery } from "convex/react";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";

import { useAuthTransition } from "@/components/auth/auth-transition";
import { useResolvedConvexAuth } from "@/components/auth/use-resolved-convex-auth";
import { useIsConvexConfigured } from "@/components/providers/convex-client-provider";
import { FollowUpDue, useLeadFollowUpClock } from "@/components/workspace/leads/lead-follow-up-summary";
import { api } from "@/convex/_generated/api";
import { Link } from "@/i18n/navigation";
import { shouldSubscribeToPrivateQuery } from "@/lib/auth-transition";
import { cn } from "@/lib/utils";
import { pathnames } from "@/routing/pathnames";

const MINUTE = 60_000;

function ConfiguredFollowUpBell({ layout = "dropdown" }: { layout?: "dropdown" | "stack" }) {
  const t = useTranslations("followUpBell");
  const { isAuthenticated, isLoading } = useResolvedConvexAuth();
  const { isSigningOut } = useAuthTransition();
  const clock = useLeadFollowUpClock();
  const now = clock === 0 ? null : Math.floor(clock / MINUTE) * MINUTE;
  const shouldLoadPrivateData = shouldSubscribeToPrivateQuery({
    isAuthenticated,
    isAuthLoading: isLoading,
    isSigningOut,
  });
  // Reuse the same gated queries as AuthAccountControl so suspended, unprovisioned,
  // or administrative accounts never trigger an active-user query from the navbar.
  const currentUser = useQuery(
    api.users.queries.getCurrentUser,
    shouldLoadPrivateData ? {} : "skip",
  );
  const accountContext = useQuery(
    api.workspace.queries.getMyAccountContext,
    shouldLoadPrivateData && currentUser && currentUser.status !== "suspended" ? {} : "skip",
  );
  const canQuery =
    now !== null &&
    shouldLoadPrivateData &&
    Boolean(currentUser && currentUser.status !== "suspended") &&
    Boolean(accountContext && !accountContext.hasAdminAccess && accountContext.providerActivityCount > 0);
  const overdue = useQuery(api.leads.followUpAlerts.getMyOverdueFollowUps, canQuery ? { now } : "skip");

  if (!overdue?.available) return null;
  const count = overdue.items.length;
  const countLabel = overdue.hasMore ? t("countCapped", { count }) : String(count);
  const stacked = layout === "stack";

  return (
    <details
      className={cn("group/bell relative min-w-0", stacked && "w-full")}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.currentTarget.open = false;
          event.currentTarget.querySelector("summary")?.focus();
        }
      }}
    >
      <summary
        aria-label={count === 0 ? t("labelEmpty") : t("label", { count: countLabel })}
        className={cn(
          "relative inline-flex min-h-11 min-w-11 cursor-pointer list-none items-center justify-center gap-2 rounded-full border border-[#142d321c] px-3 text-[0.81rem] font-bold text-[#29464b] transition-colors hover:bg-[#eefaf7] hover:text-[#09645f] focus-visible:outline-3 focus-visible:outline-[#087f7875] [&::-webkit-details-marker]:hidden",
          stacked && "w-full",
        )}
        data-testid="follow-up-bell"
        title={t("title")}
      >
        <Bell aria-hidden="true" size={17} strokeWidth={2} />
        {stacked && <span>{t("title")}</span>}
        {count > 0 && (
          <span
            aria-hidden="true"
            className={cn(
              "inline-flex min-h-5 min-w-5 items-center justify-center rounded-full bg-[#9b2c2c] px-1.5 text-[0.7rem] font-bold text-white tabular-nums",
              !stacked && "absolute -top-1 -end-1",
            )}
          >
            {countLabel}
          </span>
        )}
      </summary>
      <div
        className={
          stacked
            ? "mt-1 grid w-full gap-1 rounded-2xl border border-[#142d321c] bg-[#fcfcfa] p-2"
            : "absolute top-[calc(100%+0.55rem)] z-20 grid w-[22rem] max-w-[calc(100vw-2rem)] gap-1 rounded-2xl border border-[#142d321c] bg-white p-2 shadow-[0_18px_45px_rgba(35,65,67,0.14)] inset-inline-end-0"
        }
      >
        <p className="px-3 pt-1.5 pb-1 text-sm font-bold text-[#142d32]">{t("title")}</p>
        {count === 0 ? (
          <p className="px-3 pb-2 text-sm text-[#50676b]">{t("empty")}</p>
        ) : (
          <ul className="grid max-h-[min(60dvh,26rem)] gap-0.5 overflow-y-auto">
            {overdue.items.map((item) => (
              <li key={item.followUpId}>
                <Link
                  className="grid gap-0.5 rounded-xl px-3 py-2 text-sm no-underline transition-colors hover:bg-[#eefaf7] focus-visible:outline-3 focus-visible:outline-[#087f7875]"
                  href={item.provider.kind === "professional"
                    ? pathnames.workspaceProfessionalLead(item.listing.slug, item.leadId)
                    : pathnames.workspaceCompanyLead(item.listing.slug, item.leadId)}
                  onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                  prefetch={false}
                >
                  <span className="font-semibold wrap-anywhere text-[#142d32]">
                    <bdi>{item.title ?? t("untitled")}</bdi>
                    {" · "}
                    <bdi>{item.contactName}</bdi>
                  </span>
                  <span className="text-xs text-[#8c2d2d]">
                    {t("overdueSince")} <FollowUpDue dueDate={item.dueDate} {...(item.dueAt === undefined ? {} : { dueAt: item.dueAt })} />
                  </span>
                  <span className="text-xs wrap-anywhere text-[#50676b]"><bdi>{item.listing.displayName}</bdi></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {overdue.hasMore && <p className="px-3 pb-1.5 text-xs text-[#50676b]">{t("more")}</p>}
      </div>
    </details>
  );
}

/**
 * Workspace bell: overdue follow-ups the signed-in member is reminded about
 * (Leads assigned to them, plus unassigned Leads on listings they manage).
 * The count refreshes every minute while the workspace is open.
 */
export function FollowUpBell({ layout = "dropdown" }: { layout?: "dropdown" | "stack" }) {
  const isConfigured = useIsConvexConfigured();
  if (!isConfigured) return null;
  return <ConfiguredFollowUpBell layout={layout} />;
}
