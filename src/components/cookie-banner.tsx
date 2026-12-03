"use client";

import { Button } from "@/components/ui/button";
import { useCookieConsent } from "@/components/cookie-consent-provider";

export function CookieBanner() {
  const { consent, ready, decide } = useCookieConsent();

  if (!ready || consent !== null) return null;

  return (
    <div
      role="region"
      aria-label="Consimțământ cookie-uri"
      className="fixed inset-x-4 bottom-4 z-50 mx-auto max-w-xl rounded-lg border bg-background p-4 shadow-lg"
    >
      <p className="mb-3 text-sm">
        Folosim cookie-uri necesare și, numai cu acordul dumneavoastră,
        cookie-uri pentru reclame.
      </p>
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={() => decide(false)}>
          Doar necesare
        </Button>
        <Button onClick={() => decide(true)}>Acceptă</Button>
      </div>
    </div>
  );
}
