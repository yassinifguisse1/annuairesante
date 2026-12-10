"use client";

import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";
import { platformContactHref } from "@/lib/claim-links";

/** Dispute / contact route for a listing that already has a managing account. */
export function ManagedListingContact({
  name,
  slug,
  variant,
}: {
  name: string;
  slug: string;
  variant: "inline" | "block";
}) {
  const flow = useTranslations("claimFlow");
  const contact = platformContactHref(flow("contactSubject", { slug }));
  const className =
    "inline-flex min-h-11 items-center text-xs font-semibold text-[#09645f] underline underline-offset-4 hover:text-[#074c48] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#087f78]";
  const link =
    contact.kind === "mailto" ? (
      <a
        aria-label={`${flow("contactTeam")} – ${name}`}
        className={className}
        href={contact.href}
      >
        {flow("contactTeam")}
      </a>
    ) : (
      <Link
        aria-label={`${flow("contactTeam")} – ${name}`}
        className={className}
        href={contact.href}
      >
        {flow("contactTeam")}
      </Link>
    );
  if (variant === "inline") return link;
  return (
    <p className="text-sm leading-6 text-[#50676b]">
      {flow("managedContactHelp")} {link}
    </p>
  );
}
