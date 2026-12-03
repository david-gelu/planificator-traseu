"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

type Consent = "necessary" | "accepted" | null;

interface ConsentContextValue {
  consent: Consent;
  decide: (accepted: boolean) => void;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);
const STORAGE_KEY = "cookie_consent";

export function CookieConsentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [consent, setConsent] = useState<Consent>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === "acceptat") setConsent("accepted");
        else if (stored === "respinse") setConsent("necessary");
      } catch {
        setConsent(null);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  function decide(accepted: boolean) {
    const value = accepted ? "acceptat" : "respinse";
    try {
      localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // The decision still applies for this page session.
    }
    setConsent(accepted ? "accepted" : "necessary");
  }

  const value = useMemo(() => ({ consent, decide }), [consent]);
  return <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>;
}

export function useCookieConsent() {
  const context = useContext(ConsentContext);
  if (!context) throw new Error("useCookieConsent trebuie folosit în provider.");
  return context;
}
