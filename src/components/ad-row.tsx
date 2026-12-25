"use client";

import { usePathname } from "next/navigation";
import { useIsMobile } from "@/hooks/use-mobile";
import { adsAllowedOnPath } from "@/lib/ad-policy";
import { approvedHouseAds } from "@/lib/ads";

function AdSlot({ label, sizes }: { label: string, sizes: string }) {
  const ad = approvedHouseAds[0];
  if (!ad) {
    return (
      <div
        aria-label={label}
        className={`flex h-full ${sizes} items-center justify-center rounded-md border border-dashed text-xs text-muted-foreground`}
      >
        Spațiu publicitar
      </div>
    );
  }

  return (
    <article
      aria-label={label}
      className={`flex h-full ${sizes} items-center gap-3 rounded-md border bg-card px-3 py-2`}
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
    </article>
  );
}

export function AdRow({ position, inSidebar }: { position: "sus" | "jos", inSidebar?: boolean }) {
  const isMobile = useIsMobile();
  const pathname = usePathname();
  if (!adsAllowedOnPath(pathname)) return null;
  return (
    <aside
      aria-label={position === "sus" ? "Reclamă sus" : "Reclamă jos"}
      className={`grid h-[10dvh] min-h-20 shrink-0 grid-cols-1 gap-2 p-2 ${inSidebar ? "mt-auto" : "border-b md:grid-cols-2"}`}
    >
      <AdSlot
        label={position === "sus" ? "Reclamă de sus 1" : "Reclamă de jos 1"}
        sizes={inSidebar ? 'min-h-[15dvh]' : 'min-h-16'}
      />
      {!isMobile && !inSidebar && (
        <AdSlot
          label={position === "sus" ? "Reclamă de sus 2" : "Reclamă de jos 2"}
          sizes={inSidebar ? 'min-h-[15dvh]' : 'min-h-16'}
        />
      )}
    </aside>
  );
}
