"use client";

import { useAuthActions } from "@convex-dev/auth/react";

import { useRouter } from "@/i18n/navigation";
import { pathnames } from "@/routing/pathnames";

export function useSignOutWithoutReturnTo() {
  const { signOut } = useAuthActions();
  const router = useRouter();

  return async () => {
    router.replace(pathnames.signIn);
    await signOut();
  };
}
