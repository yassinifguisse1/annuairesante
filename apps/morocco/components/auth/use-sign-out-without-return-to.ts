"use client";

import { useAuthTransition } from "@/components/auth/auth-transition";
import type { SignOutWithoutReturnToResult } from "@/lib/auth-transition";

/**
 * Signs out and returns to the localized sign-in page with no stale returnTo.
 *
 * Returns an object — destructure it as
 * `const { signOut, isSigningOut } = useSignOutWithoutReturnTo()`. Treating the
 * result as a bare function (`const signOut = useSignOutWithoutReturnTo()`)
 * fails to type-check against {@link SignOutWithoutReturnToResult}.
 *
 * Backed by the shared {@link useAuthTransition} state so a single global
 * sign-out overlay covers private content, duplicate clicks are ignored, and
 * every sign-out entry point (account menu, dashboards, account panel) reports
 * the same in-flight status.
 */
export function useSignOutWithoutReturnTo(): SignOutWithoutReturnToResult {
  const { signOut, isSigningOut } = useAuthTransition();
  return { signOut, isSigningOut };
}
