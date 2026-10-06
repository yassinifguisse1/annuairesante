import type { Route } from "next";
import Link from "next/link";
import type { ComponentProps } from "react";

type AppPageLinkProps = Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
};

export function AppPageLink({ href, ...props }: AppPageLinkProps) {
  return <Link href={href as Route} {...props} />;
}
