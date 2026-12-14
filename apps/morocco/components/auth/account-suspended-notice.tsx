"use client";

import { Ban } from "lucide-react";
import { useTranslations } from "next-intl";

import { useSignOutWithoutReturnTo } from "@/components/auth/use-sign-out-without-return-to";
import { DataRightsEmail, hasDataRightsEmailToShow } from "@/components/legal/legal-facts";
import { cardClassName, secondaryButtonClassName } from "@/components/workspace/workspace-styles";

/**
 * Shown instead of any signed-in page while the account is suspended. Every
 * authenticated Convex function refuses the account with `ACCOUNT_SUSPENDED`,
 * so the only useful action left is signing out.
 */
export function AccountSuspendedNotice() {
  const t = useTranslations("accountSuspended");
  const { signOut, isSigningOut } = useSignOutWithoutReturnTo();

  return (
    <section
      aria-labelledby="account-suspended-title"
      className={`${cardClassName} mx-auto grid max-w-2xl gap-3`}
      data-testid="account-suspended"
      role="alert"
    >
      <span className="grid size-11 place-items-center rounded-xl bg-[#fff1f0] text-[#9b2c2c]">
        <Ban aria-hidden="true" size={22} />
      </span>
      <h1 className="text-balance text-2xl font-semibold text-[#171d1f]" id="account-suspended-title">
        {t("title")}
      </h1>
      <p className="text-pretty text-sm leading-6 text-[#456267]">{t("description")}</p>
      <p className="text-pretty text-sm leading-6 text-[#456267]">{t("help")}</p>
      {/* The address comes from config/legal.ts. While it is a placeholder the
          notice shows a "to be completed" marker outside production and no
          contact line (never a broken mailto) in production. */}
      {hasDataRightsEmailToShow() ? (
        <p className="text-pretty text-sm leading-6 text-[#456267]" data-testid="account-suspended-contact">
          {t("contact")} <DataRightsEmail />
        </p>
      ) : null}
      <button
        className={`${secondaryButtonClassName} mt-2 w-fit`}
        disabled={isSigningOut}
        onClick={() => void signOut()}
        type="button"
      >
        {t("signOut")}
      </button>
    </section>
  );
}
