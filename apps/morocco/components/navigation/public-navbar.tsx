"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";
import { isStudioPathname, pathnames } from "@/routing/pathnames";

export function PublicNavbar({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (pathname === pathnames.signIn || isStudioPathname(pathname)) {
    return null;
  }

  return children;
}
