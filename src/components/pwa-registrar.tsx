"use client";

import { useEffect } from "react";

export function PwaRegistrar() {
  useEffect(() => {
    if (!("serviceWorker" in navigator) || process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/service-worker.js").catch((error: unknown) => {
      console.error("Înregistrarea PWA a eșuat.", error);
    });
  }, []);

  return null;
}
