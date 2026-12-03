"use client";

import { useMemo, useState } from "react";
import type { GtfsRoute, GtfsStop, RoutingPackage } from "@/lib/data";

export function decodePolyline(encoded: string): Array<[number, number]> {
  let index = 0;
  let lat = 0;
  let lon = 0;
  const points: Array<[number, number]> = [];
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte: number;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += (result & 1) ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lon += (result & 1) ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lon / 1e5]);
  }
  return points;
}

export function NetworkMap({
  routes,
  stops,
  routing,
}: {
  routes: GtfsRoute[];
  stops: GtfsStop[];
  routing: RoutingPackage;
}) {
  const [selectedRoute, setSelectedRoute] = useState(routes[0]?.id ?? "");
  const [selectedDirection, setSelectedDirection] = useState("0");
  const lats = stops.map((stop) => stop.lat).filter((value) => Number.isFinite(value));
  const lons = stops.map((stop) => stop.lon).filter((value) => Number.isFinite(value));
  const bounds = useMemo(() => ({
    minLat: Math.min(...lats),
    maxLat: Math.max(...lats),
    minLon: Math.min(...lons),
    maxLon: Math.max(...lons),
  }), [lats, lons]);

  const visibleTrips = routing.trips.filter(
    (trip) =>
      (!selectedRoute || trip.routeId === selectedRoute) &&
      String(trip.directionId) === selectedDirection,
  );

  const project = ([lat, lon]: [number, number]) => {
    const x = bounds.maxLon === bounds.minLon ? 50 : ((lon - bounds.minLon) / (bounds.maxLon - bounds.minLon)) * 520 + 40;
    const y = bounds.maxLat === bounds.minLat ? 50 : ((bounds.maxLat - lat) / (bounds.maxLat - bounds.minLat)) * 330 + 35;
    return [x, y] as [number, number];
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm">
          Linie
          <select
            className="rounded-md border bg-background px-3 py-2"
            value={selectedRoute}
            onChange={(event) => setSelectedRoute(event.target.value)}
          >
            {routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.shortName}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          Sens
          <select
            className="rounded-md border bg-background px-3 py-2"
            value={selectedDirection}
            onChange={(event) => setSelectedDirection(event.target.value)}
          >
            <option value="0">Dus</option>
            <option value="1">Întors</option>
          </select>
        </label>
      </div>
      <svg
        viewBox="0 0 600 400"
        role="img"
        aria-label="Harta liniilor RATBV"
        className="h-auto w-full rounded-lg border bg-sky-50"
      >
        {visibleTrips.map((trip) => {
          const encoded = routing.shapes[trip.shapeId];
          if (!encoded) return null;
          const points = decodePolyline(encoded).map(project).map((point) => point.join(",")).join(" ");
          const route = routes.find((item) => item.id === trip.routeId);
          return (
            <polyline
              key={trip.id}
              points={points}
              fill="none"
              stroke={route?.color ?? "#075985"}
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
        {stops.map((stop) => {
          const [x, y] = project([stop.lat, stop.lon]);
          return (
            <g key={stop.id}>
              <circle cx={x} cy={y} r="5" fill="#fff" stroke="#0f172a" strokeWidth="2" />
              <title>{stop.name}</title>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
