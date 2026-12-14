"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";
import {
  isStudioPathname,
  isWorkspacePathname,
  pathnames,
} from "@/routing/pathnames";

export function PublicFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (
    pathname === pathnames.signIn ||
    isWorkspacePathname(pathname) ||
    isStudioPathname(pathname)
  ) {
    return null;
  }

  // On a short page this rests on the bottom of the window instead of leaving a gap below.
  return <div className="sticky top-[100vh]">{children}</div>;
}
