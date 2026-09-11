"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";
import { isWorkspacePathname, pathnames } from "@/routing/pathnames";

export function PublicFooter({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname === pathnames.signIn || isWorkspacePathname(pathname)) {
    return null;
  }

  return children;
}
