"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";

type Consent = "general" | "personalized" | null;

interface ConsentContextValue {
  consent: Consent;
  ready: boolean;
  decide: (choice: Exclude<Consent, null>) => void;
  openPreferences: () => void;
}

const ConsentContext = createContext<ConsentContextValue | null>(null);
const STORAGE_KEY = "cookie_consent";

export function CookieConsentProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [consent, setConsent] = useState<Consent>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const stored = localStorage.getItem(STORAGE_KEY);
        if (stored === "personalizate") setConsent("personalized");
        else if (
          stored === "generale" ||
          stored === "confirmat" ||
          stored === "acceptat" ||
          stored === "respinse"
        )
          setConsent("general");
      } catch {
        setConsent(null);
      } finally {
        setReady(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const decide = useCallback((choice: Exclude<Consent, null>) => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        choice === "personalized" ? "personalizate" : "generale",
      );
    } catch {
      // The choice still applies for this page session.
    }
    setConsent(choice);
  }, []);

  const openPreferences = useCallback(() => {
    setConsent(null);
  }, []);

  const value = useMemo(
    () => ({ consent, ready, decide, openPreferences }),
    [consent, ready, decide, openPreferences],
  );
  return (
    <ConsentContext.Provider value={value}>{children}</ConsentContext.Provider>
  );
}

export function useCookieConsent() {
  const context = useContext(ConsentContext);
  if (!context)
    throw new Error("useCookieConsent trebuie folosit în provider.");
  return context;
}
