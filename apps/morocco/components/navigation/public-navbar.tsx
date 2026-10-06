"use client";

import type { ReactNode } from "react";

import { usePathname } from "@/i18n/navigation";
import { isStudioPathname } from "@/routing/pathnames";

export function PublicNavbar({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  if (isStudioPathname(pathname)) {
    return null;
  }

  return children;
}
