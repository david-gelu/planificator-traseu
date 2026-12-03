"use client";

import { Button } from "@/components/ui/button";
import { useCookieConsent } from "@/components/cookie-consent-provider";
import Link from "next/link";

export function CookieBanner() {
  const { consent, ready, decide } = useCookieConsent();

  if (!ready || consent !== null) return null;

  return (
    <div
      role="region"
      aria-label="Informare despre cookie-uri"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-lg border bg-background p-4 shadow-lg"
    >
      <p className="mb-3 text-sm">
        Dacă accepți, un furnizor publicitar configurat ulterior poate folosi
        cookie-uri și identificatori pentru reclame bazate pe interese. Dacă
        refuzi, reclamele rămân generale. Momentan nu este conectată nicio rețea
        publicitară, deci reclamele sunt generale în ambele cazuri.
      </p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link href="/cookies" className="text-sm underline underline-offset-4">
          Politica de cookie-uri
        </Link>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Button
            variant="outline"
            className="h-auto min-h-8 whitespace-normal px-2 py-1 text-center text-xs"
            onClick={() => decide("general")}
          >
            Doar reclame generale
          </Button>
          <Button
            className="h-auto min-h-8 whitespace-normal px-2 py-1 text-center text-xs"
            onClick={() => decide("personalized")}
          >
            Acceptă personalizarea
          </Button>
        </div>
      </div>
    </div>
  );
}

export function CookiePreferencesButton() {
  const { openPreferences } = useCookieConsent();

  return (
    <Button variant="outline" onClick={openPreferences}>
      Setări cookie-uri
    </Button>
  );
}
