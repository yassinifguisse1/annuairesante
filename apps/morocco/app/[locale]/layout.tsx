import { NextIntlClientProvider, hasLocale } from "next-intl";
import {
  getMessages,
  getTranslations,
  setRequestLocale,
} from "next-intl/server";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { Footer } from "@/components/footer/footer";
import { PublicFooter } from "@/components/footer/public-footer";
import { Navbar } from "@/components/navigation/navbar";
import { PublicNavbar } from "@/components/navigation/public-navbar";
import { ConvexClientProvider } from "@/components/providers/convex-client-provider";
import { getSiteOrigin } from "@/routing/site";
import { getLocaleDirection, isSupportedLocale } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import { requirePublishedLocale } from "@/routing/resolve";

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const dynamicParams = false;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;

  if (!isSupportedLocale(locale)) {
    notFound();
  }

  const t = await getTranslations({ locale, namespace: "seo" });

  return {
    metadataBase: new URL(getSiteOrigin()),
    title: t("home.title"),
    description: t("home.description"),
  };
}

export default async function LocaleLayout({
  children,
  params,
}: Readonly<{
  children: ReactNode;
  params: Promise<{ locale: string }>;
}>) {
  const { locale } = await params;

  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  requirePublishedLocale(locale);
  setRequestLocale(locale);

  const messages = await getMessages();
  const direction = getLocaleDirection(locale);

  return (
    <html
      className="min-h-full overflow-x-clip overscroll-y-none scroll-smooth bg-[#fcfcfa]"
      data-scroll-behavior="smooth"
      dir={direction}
      lang={locale}
    >
      <body className="min-h-full min-w-[320px] overflow-x-clip overscroll-y-none bg-[radial-gradient(circle_at_8%_4%,rgba(8,127,120,0.055),transparent_22rem)] font-['Noto_Sans_Variable','Noto_Naskh_Arabic','Geeza_Pro','Tahoma','Avenir_Next',sans-serif] text-[#142d32] antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <ConvexClientProvider>
            <PublicNavbar>
              <Navbar />
            </PublicNavbar>
            {children}
            <PublicFooter>
              <Footer />
            </PublicFooter>
          </ConvexClientProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
