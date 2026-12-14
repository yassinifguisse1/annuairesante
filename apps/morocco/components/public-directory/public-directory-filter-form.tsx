"use client";

import {
  type ChangeEvent,
  type FormEvent,
  type ReactNode,
  useSyncExternalStore,
} from "react";

import { useRouter } from "@/i18n/navigation";
import {
  publicDirectoryFilterNavigationHref,
  searchParamsFromDirectoryFormData,
} from "@/routing/filters";

const subscribe = () => () => {};

/**
 * GET filter form that omits empty fields from the resulting URL.
 * Native browser serialization would emit `key=` for blank selects/inputs.
 *
 * `action` may be a locale-prefixed SEO path (`/en/professionnels-de-sante`).
 * Navigation uses next-intl's router, which expects a locale-free pathname.
 *
 * With `autoSubmit`, changing a select or checkbox applies the filters at
 * once. The form then carries `data-auto="true"` so its submit button can
 * hide; without JavaScript the button stays and the form still works.
 */
export function PublicDirectoryFilterForm({
  action,
  className,
  children,
  autoSubmit = false,
  ariaLabel,
  role,
}: {
  action: `/${string}`;
  className?: string;
  children: ReactNode;
  autoSubmit?: boolean;
  ariaLabel?: string;
  role?: "search";
}) {
  const router = useRouter();
  const hydrated = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = searchParamsFromDirectoryFormData(
      new FormData(event.currentTarget),
    );
    router.push(publicDirectoryFilterNavigationHref(action, params));
  }

  function handleChange(event: ChangeEvent<HTMLFormElement>) {
    if (!autoSubmit) return;
    const target = event.target as unknown as HTMLElement;
    if (
      target instanceof HTMLSelectElement ||
      (target instanceof HTMLInputElement && target.type === "checkbox")
    ) {
      event.currentTarget.requestSubmit();
    }
  }

  return (
    <form
      action={action}
      aria-label={ariaLabel}
      className={className}
      data-auto={autoSubmit && hydrated ? "true" : undefined}
      method="get"
      onChange={handleChange}
      onSubmit={handleSubmit}
      role={role}
    >
      {children}
    </form>
  );
}
