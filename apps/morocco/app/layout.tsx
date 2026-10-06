import { ConvexAuthNextjsServerProvider } from "@convex-dev/auth/nextjs/server";
import type { ReactNode } from "react";

import "@fontsource-variable/figtree";
import "@fontsource-variable/noto-sans";
import "./globals.css";

const isConvexConfigured = Boolean(process.env.NEXT_PUBLIC_CONVEX_URL);

export default async function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  if (!isConvexConfigured) {
    return children;
  }

  return (
    <ConvexAuthNextjsServerProvider>
      {children}
    </ConvexAuthNextjsServerProvider>
  );
}
