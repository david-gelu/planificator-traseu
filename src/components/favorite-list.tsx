"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readFavorites } from "@/lib/favorites";
import type { GtfsRoute, GtfsStop } from "@/lib/data";
import { routeSlug, stopSlug } from "@/lib/slugs";

export function FavoriteList({
  routes,
  stops,
}: {
  routes: GtfsRoute[];
  stops: GtfsStop[];
}) {
  const [favoriteRoutes, setFavoriteRoutes] = useState<string[]>([]);
  const [favoriteStops, setFavoriteStops] = useState<string[]>([]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const favorites = readFavorites();
      setFavoriteRoutes(favorites.routes);
      setFavoriteStops(favorites.stops);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const selectedRoutes = routes.filter((route) => favoriteRoutes.includes(route.id));
  const selectedStops = stops.filter((stop) => favoriteStops.includes(stop.id));

  if (!selectedRoutes.length && !selectedStops.length) {
    return <p className="text-muted-foreground">Nu ai adăugat încă linii sau stații la favorite.</p>;
  }

  return (
    <div className="grid gap-8 md:grid-cols-2">
      <section>
        <h2 className="mb-3 text-xl font-semibold">Linii favorite</h2>
        <ul className="space-y-2">
          {selectedRoutes.map((route) => (
            <li key={route.id}>
              <Link className="underline" href={`/linii/${routeSlug(route)}`}>
                Linia {route.shortName} — {route.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-xl font-semibold">Stații favorite</h2>
        <ul className="space-y-2">
          {selectedStops.map((stop) => (
            <li key={stop.id}>
              <Link className="underline" href={`/statii/${stopSlug(stop, stops)}`}>
                {stop.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
