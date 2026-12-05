"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import { divIcon, latLngBounds } from "leaflet";
import type { LatLngExpression } from "leaflet";
import {
  CircleMarker,
  MapContainer,
  Marker,
  Polyline,
  TileLayer,
  Tooltip,
  ZoomControl,
  useMap,
} from "react-leaflet";
import type { GtfsStop } from "@/lib/data";
import type { MapDirection, MapPattern, MapRoute } from "@/lib/map-data";
import { createMapRouteColors } from "@/lib/map-route-colors";
import { calculateSharedRouteOffsets } from "@/lib/shared-route-offsets";
import { Button } from "@/components/ui/button";
import { Combobox } from "@/components/ui/combobox";
import { Label } from "@/components/ui/label";

export type { MapRoute } from "@/lib/map-data";

export type NetworkMapProps = {
  routes: MapRoute[];
  stops: GtfsStop[];
  initialSelectedRouteId?: string;
  initialSelectedRouteIds?: string[];
  initialSelectedDirectionId?: string;
  showLegend?: boolean;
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
const DEFAULT_MAP_CENTER: LatLngExpression = [45.65797, 25.6012];
const TILE_URL =
  process.env.NEXT_PUBLIC_MAP_TILE_URL ||
  "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
const TILE_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';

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

function getReadableTextColor(color: string) {
  const hex = getRouteColor(color).slice(1);
  const red = Number.parseInt(hex.slice(0, 2), 16);
  const green = Number.parseInt(hex.slice(2, 4), 16);
  const blue = Number.parseInt(hex.slice(4, 6), 16);
  return (red * 299 + green * 587 + blue * 114) / 1000 > 150
    ? "#0f172a"
    : "#ffffff";
}

function createEndpointIcon(
  shortName: string,
  color: string,
  stopName: string,
) {
  const label = document.createElement("span");
  label.className = "network-route-endpoint-label";
  label.textContent = shortName;
  label.setAttribute("role", "img");
  label.setAttribute(
    "aria-label",
    `Linia ${shortName}, capăt de traseu la ${stopName || "stație necunoscută"}`,
  );
  label.style.backgroundColor = getRouteColor(color);
  label.style.color = getReadableTextColor(color);

  return divIcon({
    className: "network-route-endpoint-icon",
    html: label,
    iconSize: [34, 30],
    iconAnchor: [17, 15],
  });
}

function FitMapToBounds({
  points,
  maxZoom,
}: {
  points: Array<[number, number]>;
  maxZoom: number;
}) {
  const map = useMap();
  const bounds = useMemo(
    () => (points.length ? latLngBounds(points) : null),
    [points],
  );

  useEffect(() => {
    if (bounds?.isValid()) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom, animate: false });
    }
  }, [bounds, map, maxZoom]);

  return null;
}

function InteractiveRoutePath({
  path,
  color,
  pointOffsets,
  onToggle,
}: {
  path: MapPath;
  color: string;
  pointOffsets: number[];
  onToggle: () => void;
}) {
  const map = useMap();
  const [zoom, setZoom] = useState(map.getZoom());

  useEffect(() => {
    const updateZoom = () => setZoom(map.getZoom());
    map.on("zoomend", updateZoom);
    return () => {
      map.off("zoomend", updateZoom);
    };
  }, [map]);

  const positions = useMemo(() => {
    if (!pointOffsets.some((offset) => offset !== 0)) return path.points;

    return path.points.map(([lat, lon], index) => {
      const offset = pointOffsets[index] ?? 0;
      if (offset === 0) return [lat, lon] as [number, number];
      const previous = path.points[Math.max(index - 1, 0)];
      const next = path.points[Math.min(index + 1, path.points.length - 1)];
      const start = map.project(previous, zoom);
      const end = map.project(next, zoom);
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const length = Math.hypot(dx, dy);
      if (length === 0) return [lat, lon] as [number, number];

      const current = map.project([lat, lon], zoom);
      const shifted = map.unproject(
        [
          current.x - (dy / length) * offset,
          current.y + (dx / length) * offset,
        ],
        zoom,
      );
      return [shifted.lat, shifted.lng] as [number, number];
    });
  }, [map, path.points, pointOffsets, zoom]);

  return (
    <Fragment>
      <Polyline
        positions={positions}
        pathOptions={{
          color: "#ffffff",
          weight: 6,
          opacity: 0.9,
          lineCap: "round",
          lineJoin: "round",
          interactive: false,
        }}
      />
      <Polyline
        positions={positions}
        pathOptions={{
          color,
          weight: 4,
          opacity: 0.95,
          lineCap: "round",
          lineJoin: "round",
          className: "network-route-path",
        }}
        eventHandlers={{ click: onToggle }}
      >
        <Tooltip sticky direction="top" className="network-route-tooltip">
          Linia {path.route.shortName} — {path.route.name}
          {path.startStopName && path.endStopName
            ? ` · ${path.startStopName} – ${path.endStopName}`
            : ""}
        </Tooltip>
      </Polyline>
    </Fragment>
  );
}

export function NetworkMap({
  routes,
  stops,
  initialSelectedRouteId,
  initialSelectedRouteIds,
  initialSelectedDirectionId,
  showLegend = true,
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

  const boundsPoints = useMemo(
    () => paths.flatMap((path) => path.points),
    [paths],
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
          <MapContainer
            aria-label="Harta rețelei RATBV"
            center={DEFAULT_MAP_CENTER}
            zoom={11}
            zoomControl={false}
            scrollWheelZoom
            className="relative z-0 h-[55dvh] min-h-72 max-h-[700px] w-full sm:h-[65dvh] sm:min-h-[420px]"
          >
            <TileLayer url={TILE_URL} attribution={TILE_ATTRIBUTION} />
            <ZoomControl position="topright" />
            <FitMapToBounds
              points={boundsPoints}
              maxZoom={selectedRouteIds.length > 0 ? 30 : 15}
            />
            {paths.map((path) => (
              <Fragment key={path.key}>
                <InteractiveRoutePath
                  path={path}
                  color={
                    routeColors.get(path.route.id) ??
                    getRouteColor(path.route.color)
                  }
                  pointOffsets={sharedRouteOffsets.get(path.key) ?? []}
                  onToggle={() => toggleRoute(path.route.id)}
                />
              </Fragment>
            ))}
            {selectedRouteIds.length > 0 &&
              paths.flatMap((path) => {
                const start = path.points[0];
                const end = path.points[path.points.length - 1];
                return [
                  <Marker
                    key={`${path.key}:start`}
                    position={start}
                    icon={createEndpointIcon(
                      path.route.shortName,
                      routeColors.get(path.route.id) ??
                        getRouteColor(path.route.color),
                      path.startStopName,
                    )}
                    title={`Linia ${path.route.shortName}, capăt: ${path.startStopName || "stație necunoscută"}`}
                    zIndexOffset={100}
                  >
                    <Tooltip direction="top">
                      Linia {path.route.shortName} ·{" "}
                      {path.startStopName || "Capăt de traseu"}
                    </Tooltip>
                  </Marker>,
                  <Marker
                    key={`${path.key}:end`}
                    position={end}
                    icon={createEndpointIcon(
                      path.route.shortName,
                      routeColors.get(path.route.id) ??
                        getRouteColor(path.route.color),
                      path.endStopName,
                    )}
                    title={`Linia ${path.route.shortName}, capăt: ${path.endStopName || "stație necunoscută"}`}
                    zIndexOffset={100}
                  >
                    <Tooltip direction="top">
                      Linia {path.route.shortName} ·{" "}
                      {path.endStopName || "Capăt de traseu"}
                    </Tooltip>
                  </Marker>,
                ];
              })}
            {selectedRouteIds.length > 0 &&
              visibleStops.map((stop) => (
                <CircleMarker
                  key={stop.id}
                  center={[stop.lat, stop.lon]}
                  radius={4}
                  pathOptions={{
                    color: "#0f172a",
                    weight: 1.5,
                    fillColor: "#ffffff",
                    fillOpacity: 1,
                  }}
                >
                  <Tooltip>{stop.name}</Tooltip>
                </CircleMarker>
              ))}
          </MapContainer>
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
                    className="grid min-w-9 place-items-center rounded-full px-1.5 py-0.5 text-xs font-bold"
                    style={{
                      backgroundColor:
                        routeColors.get(route.id) ?? getRouteColor(route.color),
                      color: getReadableTextColor(
                        routeColors.get(route.id) ?? route.color,
                      ),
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
                  className="grid min-w-9 place-items-center rounded-full px-1.5 py-0.5 text-xs font-bold"
                  style={{
                    backgroundColor:
                      routeColors.get(route.id) ?? getRouteColor(route.color),
                    color: getReadableTextColor(
                      routeColors.get(route.id) ?? route.color,
                    ),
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
