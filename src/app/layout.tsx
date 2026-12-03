import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { AppSidebar } from "@/components/app-sidebar";
import { AdRow } from "@/components/ad-row";
import { CookieBanner } from "@/components/cookie-banner";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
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
  description:
    "Planifică călătorii cu RATBV în Brașov și Zona Metropolitană.",
  metadataBase: process.env.NEXT_PUBLIC_SITE_URL
    ? new URL(process.env.NEXT_PUBLIC_SITE_URL)
    : undefined,
  alternates: {
    canonical: "/",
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
    >
      <body className="min-h-full">
        <TooltipProvider>
          <SidebarProvider>
            <AppSidebar />
            <SidebarInset className="min-w-0">
              <AdRow position="sus" />
              <header className="sticky top-0 z-30 flex h-12 items-center border-b bg-background/95 px-3 backdrop-blur md:hidden">
                <SidebarTrigger aria-label="Deschide meniul" />
              </header>
              <main className="min-h-[calc(100dvh-10dvh*2-3rem)]">
                {children}
              </main>
              <AdRow position="jos" />
            </SidebarInset>
          </SidebarProvider>
          <CookieBanner />
        </TooltipProvider>
      </body>
    </html>
  );
}
