"use client";

import Link from "next/link";
import { useIsMobile } from "@/hooks/use-mobile";
import { approvedHouseAds } from "@/lib/ads";

function AdSlot({ label }: { label: string }) {
  const ad = approvedHouseAds[0];
  if (!ad) {
    return (
      <div
        aria-label={label}
        className="flex h-full min-h-16 items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground"
      >
        Spațiu publicitar
      </div>
    );
  }

  return (
    <article
      aria-label={label}
      className="flex h-full min-h-16 items-center gap-3 rounded-md border bg-card px-3 py-2"
    >
      <span className="shrink-0 rounded bg-muted px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
        Publicitate
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold">{ad.title}</p>
        <p className="hidden truncate text-xs text-muted-foreground sm:block">
          {ad.description}
        </p>
      </div>
      <Link
        href={ad.href}
        className="shrink-0 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:opacity-90"
      >
        Deschide
      </Link>
    </article>
  );
}

export function AdRow({ position }: { position: "sus" | "jos" }) {
  const isMobile = useIsMobile();
  return (
    <aside
      aria-label={position === "sus" ? "Reclamă sus" : "Reclamă jos"}
      className="grid h-[10dvh] min-h-20 shrink-0 grid-cols-1 gap-2 border-b p-2 md:grid-cols-2"
    >
      <AdSlot
        label={position === "sus" ? "Reclamă de sus 1" : "Reclamă de jos 1"}
      />
      {!isMobile && (
        <AdSlot
          label={position === "sus" ? "Reclamă de sus 2" : "Reclamă de jos 2"}
        />
      )}
    </aside>
  );
}
