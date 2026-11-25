import type { ReactNode } from "react";

import { AccountWorkspaceShell } from "@/components/workspace/account-workspace-shell";

export default function AccountWorkspaceLayout({ children }: { children: ReactNode }) {
  return <AccountWorkspaceShell>{children}</AccountWorkspaceShell>;
}
