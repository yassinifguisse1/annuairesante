import type { ReactNode } from "react";

import "@fontsource-variable/figtree";
import "@fontsource-variable/noto-sans";
import "./globals.css";

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return children;
}
