"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";

const COOKIE_CONSENT_KEY = "cookie_consent";

export function CookieBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setVisible(localStorage.getItem(COOKIE_CONSENT_KEY) === null);
      } catch {
        setVisible(true);
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  function accept(value: "acceptat" | "respinse") {
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, value);
    } catch {
      // Consent remains visible only for this session.
    }
    setVisible(false);
  }

  if (!visible) return null;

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
        <Button variant="outline" onClick={() => accept("respinse")}>
          Doar necesare
        </Button>
        <Button onClick={() => accept("acceptat")}>Acceptă</Button>
      </div>
    </div>
  );
}
