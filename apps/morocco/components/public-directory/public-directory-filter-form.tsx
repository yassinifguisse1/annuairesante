"use client";

import { type FormEvent, type ReactNode } from "react";

import { useRouter } from "@/i18n/navigation";
import {
  publicDirectoryFilterNavigationHref,
  searchParamsFromDirectoryFormData,
} from "@/routing/filters";

/**
 * GET filter form that omits empty fields from the resulting URL.
 * Native browser serialization would emit `key=` for blank selects/inputs.
 *
 * `action` may be a locale-prefixed SEO path (`/en/professionnels-de-sante`).
 * Navigation uses next-intl's router, which expects a locale-free pathname.
 */
export function PublicDirectoryFilterForm({
  action,
  className,
  children,
}: {
  action: `/${string}`;
  className?: string;
  children: ReactNode;
}) {
  const router = useRouter();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = searchParamsFromDirectoryFormData(
      new FormData(event.currentTarget),
    );
    router.push(publicDirectoryFilterNavigationHref(action, params));
  }

  return (
    <form
      action={action}
      className={className}
      method="get"
      onSubmit={handleSubmit}
    >
      {children}
    </form>
  );
}
