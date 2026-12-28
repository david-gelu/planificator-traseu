"use client";

import { useMemo, useState } from "react";
import type { GtfsStop } from "@/lib/data";
import type { MapDirection, MapPattern, MapRoute } from "@/lib/map-data";
import { createMapRouteColors } from "@/lib/map-route-colors";
import { calculateSharedRouteOffsets } from "@/lib/shared-route-offsets";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";
import {
  MAP_MAX_ZOOM,
  NetworkMapCanvas,
  type MapCanvasPath,
  type MapCanvasStop,
} from "./network-map-canvas";

export type { MapRoute } from "@/lib/map-data";

import type { MapHighlight } from "@/lib/journey-map";

export type NetworkMapProps = {
  routes: MapRoute[];
  stops: GtfsStop[];
  initialSelectedRouteId?: string;
  initialSelectedRouteIds?: string[];
  initialSelectedDirectionId?: string;
  showLegend?: boolean;
  highlights?: MapHighlight[];
  walkLines?: Array<Array<[number, number]>>;
  fitOnlyHighlights?: boolean;
};

type VisiblePattern = {
  route: MapRoute;
  direction: MapDirection;
  pattern: MapPattern;
};

type MapPath = {
  key: string;
  route: MapRoute;
  directionIds: Set<number>;
  points: Array<[number, number]>;
  startStopName: string;
  endStopName: string;
};

const ALL_ROUTES = "__all_routes__";
const MULTIPLE_ROUTES = "__multiple_routes__";
const ALL_DIRECTIONS = "__all_directions__";
const ROUTE_COLOR_PATTERN = /^#[\da-f]{6}$/i;
// Zoom MapLibre (cu 1 mai mic decât cel Leaflet de dinainte: 15 devine 14).
const NETWORK_FIT_MAX_ZOOM = 14;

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
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lon / 1e5]);
  }
  return points;
}

function getRouteColor(color: string) {
  return ROUTE_COLOR_PATTERN.test(color) ? color : "#075985";
}

export function NetworkMap({
  routes,
  stops,
  initialSelectedRouteId,
  initialSelectedRouteIds,
  initialSelectedDirectionId,
  showLegend = true,
  highlights,
  walkLines,
  fitOnlyHighlights,
}: NetworkMapProps) {
  const requestedRouteIds =
    initialSelectedRouteIds ??
    (initialSelectedRouteId ? [initialSelectedRouteId] : []);
  const initialRouteIds = Array.from(
    new Set(
      requestedRouteIds.filter((routeId) =>
        routes.some((route) => route.id === routeId),
      ),
    ),
  );
  const initialRoute =
    initialRouteIds.length === 1
      ? routes.find((route) => route.id === initialRouteIds[0])
      : undefined;
  const [selectedRouteIds, setSelectedRouteIds] =
    useState<string[]>(initialRouteIds);
  const [selectedDirectionId, setSelectedDirectionId] = useState(
    initialSelectedDirectionId ??
    (initialRoute?.directions[0]
      ? String(initialRoute.directions[0].id)
      : ALL_DIRECTIONS),
  );
  const routeColors = useMemo(() => createMapRouteColors(routes), [routes]);
  const stopsById = useMemo(
    () => new Map(stops.map((stop) => [stop.id, stop])),
    [stops],
  );
  const selectedRoutes = selectedRouteIds
    .map((routeId) => routes.find((route) => route.id === routeId))
    .filter((route): route is MapRoute => route !== undefined);
  const selectedRoute =
    selectedRoutes.length === 1 ? selectedRoutes[0] : undefined;
  const routeSelectValue =
    selectedRouteIds.length === 0
      ? ALL_ROUTES
      : selectedRouteIds.length === 1
        ? selectedRouteIds[0]
        : MULTIPLE_ROUTES;
  const directions = selectedRoute?.directions ?? [];
  const routeOptions = useMemo(
    () => [
      { value: ALL_ROUTES, label: "Toate liniile" },
      {
        value: MULTIPLE_ROUTES,
        label: "Mai multe linii selectate",
        disabled: true,
      },
      ...routes.map((route) => ({
        value: route.id,
        label: `Linia ${route.shortName} — ${route.name}`,
      })),
    ],
    [routes],
  );
  const directionOptions = directions.map((direction) => ({
    value: String(direction.id),
    label: `Sens ${direction.id === 0 ? "dus" : "întors"}`,
  }));

  const allPatterns = useMemo<VisiblePattern[]>(
    () =>
      routes.flatMap((route) =>
        route.directions.flatMap((direction) =>
          direction.patterns.map((pattern) => ({
            route,
            direction,
            pattern,
          })),
        ),
      ),
    [routes],
  );

  const visiblePatterns = useMemo(
    () =>
      allPatterns.filter(
        ({ route, direction }) =>
          (selectedRouteIds.length === 0 ||
            selectedRouteIds.includes(route.id)) &&
          (selectedRouteIds.length !== 1 ||
            selectedDirectionId === ALL_DIRECTIONS ||
            String(direction.id) === selectedDirectionId),
      ),
    [allPatterns, selectedDirectionId, selectedRouteIds],
  );

  const visibleStops = useMemo(() => {
    const stopIds = new Set(
      visiblePatterns.flatMap(({ pattern }) => pattern.stopIds),
    );
    return Array.from(stopIds)
      .map((stopId) => stopsById.get(stopId))
      .filter((stop): stop is GtfsStop => stop !== undefined);
  }, [stopsById, visiblePatterns]);

  const allPaths = useMemo(() => {
    const pathsByKey = new Map<string, MapPath>();
    allPatterns.forEach(({ route, direction, pattern }) => {
      const startStopName = stopsById.get(pattern.stopIds[0] ?? "")?.name ?? "";
      const endStopName =
        stopsById.get(pattern.stopIds[pattern.stopIds.length - 1] ?? "")
          ?.name ?? "";
      const geometries = pattern.geometries.length
        ? pattern.geometries.map((geometry) => ({
          key: `${route.id}:${geometry}`,
          points: decodePolyline(geometry),
        }))
        : [
          {
            key: `${route.id}:${direction.id}:${pattern.stopIds.join("|")}`,
            points: pattern.stopIds
              .map((stopId) => stopsById.get(stopId))
              .filter((stop): stop is GtfsStop => stop !== undefined)
              .map((stop) => [stop.lat, stop.lon] as [number, number]),
          },
        ];

      geometries.forEach(({ key, points }) => {
        const validPoints = points.filter(
          ([lat, lon]) => Number.isFinite(lat) && Number.isFinite(lon),
        );
        if (validPoints.length <= 1) return;
        const existing = pathsByKey.get(key);
        if (existing) {
          existing.directionIds.add(direction.id);
        } else {
          pathsByKey.set(key, {
            key,
            route,
            directionIds: new Set([direction.id]),
            points: validPoints,
            startStopName,
            endStopName,
          });
        }
      });
    });
    return Array.from(pathsByKey.values());
  }, [allPatterns, stopsById]);

  const paths = useMemo(
    () =>
      allPaths.filter(
        (path) =>
          (selectedRouteIds.length === 0 ||
            selectedRouteIds.includes(path.route.id)) &&
          (selectedRouteIds.length !== 1 ||
            selectedDirectionId === ALL_DIRECTIONS ||
            path.directionIds.has(Number(selectedDirectionId))),
      ),
    [allPaths, selectedDirectionId, selectedRouteIds],
  );

  const sharedRouteOffsets = useMemo(
    () =>
      calculateSharedRouteOffsets(
        paths.map(({ key, route, points }) => ({
          key,
          routeId: route.id,
          points,
        })),
        routes.map((route) => route.id),
      ),
    [paths, routes],
  );

  // Datele pregătite pentru harta MapLibre.
  const canvasPaths = useMemo<MapCanvasPath[]>(
    () =>
      paths.map((path) => ({
        key: path.key,
        routeId: path.route.id,
        color: routeColors.get(path.route.id) ?? getRouteColor(path.route.color),
        shortName: path.route.shortName,
        label:
          `Linia ${path.route.shortName} — ${path.route.name}` +
          (path.startStopName && path.endStopName
            ? ` · ${path.startStopName} – ${path.endStopName}`
            : ""),
        startStopName: path.startStopName,
        endStopName: path.endStopName,
        points: path.points,
      })),
    [paths, routeColors],
  );

  // Stațiile apar pe hartă doar când e selectată cel puțin o linie.
  const canvasStops = useMemo<MapCanvasStop[]>(
    () =>
      selectedRouteIds.length > 0
        ? visibleStops.map(({ id, name, lat, lon }) => ({
          id,
          name,
          lat,
          lon,
        }))
        : [],
    [selectedRouteIds.length, visibleStops],
  );

  const toggleRoute = (routeId: string) => {
    const nextRouteIds = selectedRouteIds.includes(routeId)
      ? selectedRouteIds.filter((selectedId) => selectedId !== routeId)
      : [...selectedRouteIds, routeId];
    setSelectedRouteIds(nextRouteIds);

    if (nextRouteIds.length === 1) {
      const route = routes.find(
        (candidate) => candidate.id === nextRouteIds[0],
      );
      setSelectedDirectionId(
        route?.directions[0] ? String(route.directions[0].id) : ALL_DIRECTIONS,
      );
    } else {
      setSelectedDirectionId(ALL_DIRECTIONS);
    }
  };

  const selectRoute = (value: string) => {
    if (value === ALL_ROUTES) {
      setSelectedRouteIds([]);
      setSelectedDirectionId(ALL_DIRECTIONS);
      return;
    }

    const route = routes.find((candidate) => candidate.id === value);
    setSelectedRouteIds([value]);
    setSelectedDirectionId(
      route?.directions[0] ? String(route.directions[0].id) : ALL_DIRECTIONS,
    );
  };

  return (
    <div className="w-full min-w-0">
      <div className="mb-4 grid min-w-0 grid-cols-1 gap-3 sm:flex sm:flex-wrap">
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm sm:flex">
          <Label htmlFor="network-map-route">Linie</Label>
          <Combobox
            id="network-map-route"
            aria-label="Linie"
            className="sm:w-auto sm:flex-none sm:min-w-52"
            options={routeOptions}
            value={routeSelectValue}
            onValueChange={selectRoute}
            placeholder="Alege o linie"
            searchPlaceholder="Caută o linie..."
          />
        </div>
        <div className="grid min-w-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-2 text-sm sm:flex">
          <Label htmlFor="network-map-direction">Sens</Label>
          <Combobox
            id="network-map-direction"
            aria-label="Sensul traseului"
            className="sm:w-auto"
            options={directionOptions}
            value={selectedDirectionId}
            onValueChange={setSelectedDirectionId}
            disabled={!selectedRoute}
            placeholder="Alege sensul"
            searchPlaceholder="Caută un sens..."
          />
        </div>
      </div>

      <div
        className={
          showLegend
            ? "grid min-w-0 grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]"
            : "grid min-w-0 grid-cols-1"
        }
      >
        <div className="relative z-0 isolate min-w-0 overflow-hidden rounded-lg border">
          <NetworkMapCanvas
            ariaLabel="Harta rețelei RATBV"
            className="z-0 h-[55dvh] min-h-72 max-h-[700px] w-full sm:h-[65dvh] sm:min-h-[420px]"
            paths={canvasPaths}
            offsets={sharedRouteOffsets}
            stops={canvasStops}
            showEndpoints={selectedRouteIds.length > 0}
            fitMaxZoom={
              selectedRouteIds.length > 0 ? MAP_MAX_ZOOM : NETWORK_FIT_MAX_ZOOM
            }
            onToggleRoute={toggleRoute}
            highlights={highlights}
            walkLines={walkLines}
            fitOnlyHighlights={fitOnlyHighlights}
          />
        </div>

        {showLegend && (
          <aside className="rounded-lg border bg-card p-4">
            <h2 className="mb-1 text-lg font-semibold">Legendă</h2>
            <p className="mb-3 text-sm text-muted-foreground">
              {routes.length} linii · selectează una sau mai multe pentru a le
              evidenția
            </p>
            <div className="max-h-[420px] space-y-1 overflow-y-auto pr-2">
              {routes.map((route) => (
                <Button
                  key={route.id}
                  type="button"
                  variant="ghost"
                  aria-label={`Arată linia ${route.shortName} — ${route.name}`}
                  aria-pressed={selectedRouteIds.includes(route.id)}
                  onClick={() => toggleRoute(route.id)}
                  className="h-auto w-full justify-start gap-2 rounded-md px-2 py-1.5 text-left text-sm font-normal aria-pressed:bg-muted"
                >
                  <span
                    aria-hidden="true"
                    className="grid min-w-9 place-items-center rounded-full border-2 bg-card px-1.5 py-0.5 text-xs font-bold text-card-foreground"
                    style={{
                      borderColor:
                        routeColors.get(route.id) ?? getRouteColor(route.color),
                    }}
                  >
                    {route.shortName}
                  </span>
                  <span className="min-w-0 truncate">{route.name}</span>
                </Button>
              ))}
            </div>
          </aside>
        )}
      </div>

      {selectedRoute ? (
        <section className="mt-5 rounded-lg border bg-card p-4">
          <h2 className="mb-3 text-lg font-semibold">
            Linia {selectedRoute.shortName}: {selectedRoute.name}
          </h2>
          <div className="space-y-5">
            {visiblePatterns.map(({ direction, pattern }) => (
              <div key={`${direction.id}-${pattern.stopIds.join("-")}`}>
                <h3 className="mb-2 text-sm font-medium text-muted-foreground">
                  {pattern.headsign
                    ? `Spre ${pattern.headsign}`
                    : `Sens ${direction.id === 0 ? "dus" : "întors"}`}
                </h3>
                <ol className="flex flex-wrap gap-2">
                  {pattern.stopIds.map((stopId, index) => {
                    const stop = stopsById.get(stopId);
                    return stop ? (
                      <li
                        key={`${stopId}-${index}`}
                        className="flex items-center gap-2 rounded-full border bg-background px-3 py-1.5 text-sm"
                      >
                        <span className="grid size-5 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                          {index + 1}
                        </span>
                        {stop.name}
                      </li>
                    ) : null;
                  })}
                </ol>
              </div>
            ))}
          </div>
        </section>
      ) : selectedRoutes.length > 1 ? (
        <section className="mt-5 rounded-lg border bg-card p-4">
          <h2 className="mb-3 text-lg font-semibold">
            Linii evidențiate ({selectedRoutes.length})
          </h2>
          <ul className="space-y-2">
            {selectedRoutes.map((route) => (
              <li key={route.id} className="flex items-center gap-2 text-sm">
                <span
                  aria-hidden="true"
                  className="grid min-w-9 place-items-center rounded-full border-2 bg-card px-1.5 py-0.5 text-xs font-bold text-card-foreground"
                  style={{
                    borderColor:
                      routeColors.get(route.id) ?? getRouteColor(route.color),
                  }}
                >
                  {route.shortName}
                </span>
                {route.name}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Rețeaua completă: {routes.length} linii și {visibleStops.length}{" "}
          stații. Selectează o linie din legendă sau din selector pentru a vedea
          stațiile și sensurile traseului.
        </p>
      )}
    </div>
  );
}
