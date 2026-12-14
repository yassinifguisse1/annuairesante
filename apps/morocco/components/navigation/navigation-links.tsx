"use client";

import { Link, usePathname } from "@/i18n/navigation";
import { isActiveNavHref } from "@/config/navigation";

export type NavigationLinkItem = {
  href: string;
  label: string;
};

type NavigationLinksProps = {
  items: readonly NavigationLinkItem[];
  label: string;
  variant: "desktop" | "mobile";
};

export function NavigationLinks({
  items,
  label,
  variant,
}: NavigationLinksProps) {
  const pathname = usePathname();
  const mobile = variant === "mobile";

  return (
    <nav
      className={
        mobile
          ? "grid gap-0.5"
          : "hidden min-w-0 items-center justify-center gap-[clamp(0.75rem,1.2vw,1.45rem)] min-[1440px]:flex"
      }
      aria-label={label}
    >
      {items.map((item) => {
        const current = isActiveNavHref(pathname, item.href);

        return (
          <Link
            className={
              mobile
                ? `flex min-h-[2.9rem] items-center rounded-xl px-3 text-[0.9rem] font-[590] no-underline transition-colors focus-visible:outline-3 focus-visible:outline-[#087f7875] ${
                    current
                      ? "bg-[#eefaf7] text-[#09645f]"
                      : "text-[#29464b] hover:bg-[#eefaf7] hover:text-[#09645f]"
                  }`
                : `relative min-h-11 content-center whitespace-nowrap text-[0.81rem] font-[590] no-underline transition-colors after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:bg-[#087f78] after:transition-transform after:duration-300 focus-visible:outline-3 focus-visible:outline-[#087f7875] motion-reduce:after:transition-none ${
                    current
                      ? "text-[#09645f] after:scale-x-100"
                      : "text-[#29464b] after:scale-x-0 hover:text-[#09645f] hover:after:scale-x-100"
                  }`
            }
            href={item.href}
            key={item.href}
            aria-current={current ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
