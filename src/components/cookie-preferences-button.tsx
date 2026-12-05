"use client";

import { useState } from "react";
import { useCookieConsent } from "@/components/cookie-consent-provider";
import { Button } from "@/components/ui/button";

declare global {
  interface Window {
    googlefc?: { showRevocationMessage?: () => void };
  }
}

export function CookiePreferencesButton() {
  const { openPreferences, ready } = useCookieConsent();
  const [fallbackMessage, setFallbackMessage] = useState(false);

  function openAdPreferences() {
    if (window.googlefc?.showRevocationMessage) {
      setFallbackMessage(false);
      window.googlefc.showRevocationMessage();
      return;
    }

    openPreferences();
    setFallbackMessage(true);
  }

  return (
    <div className="space-y-2">
      <Button
        type="button"
        variant="outline"
        onClick={openAdPreferences}
        disabled={!ready}
      >
        Modifică preferințele pentru reclame
      </Button>
      {fallbackMessage && (
        <p role="status" className="text-sm text-muted-foreground">
          Google CMP nu este încă disponibil; au fost redeschise preferințele
          locale pentru reclame.
        </p>
      )}
    </div>
  );
}
