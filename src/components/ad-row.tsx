"use client";

import { useCookieConsent } from "@/components/cookie-consent-provider";
import { useIsMobile } from "@/hooks/use-mobile";

function AdSlot({ label }: { label: string }) {
  const adsEnabled = process.env.NEXT_PUBLIC_ADS_ENABLED === "true";
  const { consent } = useCookieConsent();

  if (!adsEnabled) {
    return (
      <div
        aria-label={label}
        className="flex h-full min-h-16 items-center justify-center rounded-md border border-dashed border-slate-300 text-xs text-slate-500"
      >
        Spațiu publicitar
      </div>
    );
  }

  return (
    <div
      data-ad-slot={consent === "accepted" ? label : undefined}
      className="h-full min-h-16"
    />
  );
}

export function AdRow({ position }: { position: "sus" | "jos" }) {
  const isMobile = useIsMobile();
  return (
    <aside
      aria-label={position === "sus" ? "Reclamă sus" : "Reclamă jos"}
      className="grid h-[10dvh] min-h-20 grid-cols-1 gap-2 border-b p-2 md:grid-cols-2"
    >
      <AdSlot label={position === "sus" ? "Reclamă de sus 1" : "Reclamă de jos 1"} />
      {!isMobile && (
        <AdSlot label={position === "sus" ? "Reclamă de sus 2" : "Reclamă de jos 2"} />
      )}
    </aside>
  );
}
