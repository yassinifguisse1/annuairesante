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

  if (
    pathname === pathnames.signIn ||
    isWorkspacePathname(pathname) ||
    isStudioPathname(pathname)
  ) {
    return null;
  }

  return children;
}
