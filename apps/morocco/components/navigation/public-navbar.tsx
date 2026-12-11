"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";
import {
  isStudioPathname,
  isWorkspacePathname,
  pathnames,
} from "@/routing/pathnames";

export function PublicNavbar({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname === pathnames.signIn || isStudioPathname(pathname)) {
    return null;
  }

  return children;
}

/**
 * Renders full public directory navigation on public pages and a slimmed-down
 * header (BrandLogo + language + account access, without duplicate directory
 * links or "Add an activity") on `/espace/*` workspace routes.
 */
export function PublicNavbarContent({
  publicContent,
  workspaceContent,
}: {
  publicContent: ReactNode;
  workspaceContent: ReactNode;
}) {
  const pathname = usePathname();
  return isWorkspacePathname(pathname) ? workspaceContent : publicContent;
}
