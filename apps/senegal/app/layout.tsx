import { getTextDirection } from "@annuaire-sante/i18n/direction";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { countryConfig } from "@/config/country";

import "./globals.css";

export const metadata: Metadata = {
  title: countryConfig.siteName,
  description: countryConfig.siteName,
};

export default function RootLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <html
      dir={getTextDirection(countryConfig.defaultLocale)}
      lang={countryConfig.defaultLocale}
    >
      <body>{children}</body>
    </html>
  );
}
