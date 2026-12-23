import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Script from "next/script";
import { AppSidebar } from "@/components/app-sidebar";
import { AdRow } from "@/components/ad-row";
import { CookieBanner } from "@/components/cookie-banner";
import { MediaNetGated } from "@/components/medianet-gated";
import { SiteJsonLd } from "@/components/site-json-ld";
import { CookieConsentProvider } from "@/components/cookie-consent-provider";
import { PwaRegistrar } from "@/components/pwa-registrar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { ThemeToggle } from "@/components/theme-toggle";
import { adsIntegrationActive, googleAdsenseScriptUrl } from "@/lib/ad-config";
import { alertCount } from "@/lib/alert-count";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "Planificator traseu Brașov",
    template: "%s | Planificator Brașov",
  },
  description: "Planifică călătorii cu RATBV în Brașov și Zona Metropolitană.",
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL
    ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
    : undefined,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "ro_RO",
    siteName: "Planificator traseu Brașov",
    title: "Planificator traseu Brașov",
    description:
      "Planifică călătorii cu RATBV în Brașov și Zona Metropolitană.",
    images: process.env.NEXT_PUBLIC_SITE_URL
      ? [
          {
            url: "/og-image.svg",
            width: 1200,
            height: 630,
            alt: "Planificator traseu Brașov",
          },
        ]
      : [],
  },
  twitter: {
    card: "summary_large_image",
    title: "Planificator traseu Brașov",
    description:
      "Planifică călătorii cu RATBV în Brașov și Zona Metropolitană.",
    images: process.env.NEXT_PUBLIC_SITE_URL ? ["/og-image.svg"] : [],
  },
};

export const viewport: Viewport = {
  themeColor: "#075985",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="ro"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        {googleAdsenseScriptUrl && (
          <script async src={googleAdsenseScriptUrl} crossOrigin="anonymous" />
        )}
      </head>
      <body className="h-dvh overflow-hidden">
        <Script src="/theme-init.js" strategy="beforeInteractive" />
        <SiteJsonLd />
        <ThemeProvider>
          <CookieConsentProvider>
            <TooltipProvider>
              <SidebarProvider className="h-dvh min-h-0 overflow-hidden">
                <AppSidebar alertCount={alertCount} />
                <SidebarInset className="h-dvh min-h-0 min-w-0 overflow-hidden">
                  <AdRow position="sus" />
                  <div
                    data-scroll-region="app"
                    className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-y-contain"
                  >
                    <header className="sticky top-0 z-30 flex h-12 items-center border-b bg-background/95 px-3 backdrop-blur md:hidden">
                      <SidebarTrigger aria-label="Deschide meniul" />
                      <span className="flex-1" />
                      <ThemeToggle />
                    </header>
                    {children}
                  </div>
                  <AdRow position="jos" />
                </SidebarInset>
              </SidebarProvider>
              {!adsIntegrationActive && <CookieBanner />}
            </TooltipProvider>
          </CookieConsentProvider>
        </ThemeProvider>
        <MediaNetGated />
        <PwaRegistrar />
      </body>
    </html>
  );
}
