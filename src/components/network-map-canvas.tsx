"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Feature, FeatureCollection, LineString, Point } from "geojson";
import type {
  GeoJSONSource,
  Map as MapLibreMap,
  PointLike,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { readIsDark, subscribeToTheme } from "@/lib/map-theme";


type MapLibreModule = typeof import("maplibre-gl");

export type MapCanvasPath = {
  key: string;
  routeId: string;
  color: string;
  shortName: string;
  /** Textul din tooltip la hover. */
  label: string;
  startStopName: string;
  endStopName: string;
  /** Puncte [lat, lon], ca în datele GTFS. */
  points: Array<[number, number]>;
};

export type MapCanvasStop = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export type NetworkMapCanvasProps = {
  paths: MapCanvasPath[];
  /** Decalaje în pixeli pe punct, pentru liniile care împart același traseu. */
  offsets: ReadonlyMap<string, number[]>;
  stops: MapCanvasStop[];
  showEndpoints: boolean;
  /** Zoom maxim la potrivirea hărții pe traseele vizibile. */
  fitMaxZoom: number;
  onToggleRoute: (routeId: string) => void;
  ariaLabel: string;
  className?: string;
};

// Stiluri vectoriale OpenFreeMap (fără cheie API, uz comercial permis).
const STYLE_LIGHT =
  process.env.NEXT_PUBLIC_MAP_STYLE_LIGHT ||
  "https://tiles.openfreemap.org/styles/positron";
const STYLE_DARK =
  process.env.NEXT_PUBLIC_MAP_STYLE_DARK ||
  "https://tiles.openfreemap.org/styles/dark";

// Atribuirea este obligatorie: OpenFreeMap, OpenMapTiles și OpenStreetMap.
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> ' +
  '&copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';

// MapLibre folosește [lon, lat]. Zoom-ul MapLibre este cu 1 mai mic decât cel Leaflet.
const DEFAULT_CENTER: [number, number] = [25.6012, 45.65797];
const DEFAULT_ZOOM = 10;
export const MAP_MIN_ZOOM = 7;
export const MAP_MAX_ZOOM = 18;

const ROUTES_SOURCE = "network-routes";
const STOPS_SOURCE = "network-stops";
const ROUTES_HALO_LAYER = "network-routes-halo";
const ROUTES_LINE_LAYER = "network-routes-line";
const ROUTES_HIT_LAYER = "network-routes-hit";
const STOPS_LAYER = "network-stops-circle";
const STOPS_HIT_LAYER = "network-stops-hit";

type RouteFeature = Feature<
  LineString,
  { key: string; routeId: string; color: string; label: string }
>;
type StopFeature = Feature<Point, { id: string; name: string }>;
type RoutesData = FeatureCollection<LineString, RouteFeature["properties"]>;
type StopsData = FeatureCollection<Point, StopFeature["properties"]>;

const EMPTY_ROUTES: RoutesData = { type: "FeatureCollection", features: [] };
const EMPTY_STOPS: StopsData = { type: "FeatureCollection", features: [] };

// Stratul se recreează după fiecare schimbare de stil (temă), deci e idempotent.
function installLayers(
  map: MapLibreMap,
  routes: RoutesData,
  stops: StopsData,
) {
  if (!map.getSource(ROUTES_SOURCE)) {
    map.addSource(ROUTES_SOURCE, { type: "geojson", data: routes });
  }
  if (!map.getSource(STOPS_SOURCE)) {
    map.addSource(STOPS_SOURCE, { type: "geojson", data: stops });
  }
  if (!map.getLayer(ROUTES_HALO_LAYER)) {
    map.addLayer({
      id: ROUTES_HALO_LAYER,
      type: "line",
      source: ROUTES_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": "#ffffff",
        "line-width": 6,
        "line-opacity": 0.9,
      },
    });
  }
  if (!map.getLayer(ROUTES_LINE_LAYER)) {
    map.addLayer({
      id: ROUTES_LINE_LAYER,
      type: "line",
      source: ROUTES_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: {
        "line-color": ["get", "color"],
        "line-width": 4,
        "line-opacity": 0.95,
      },
    });
  }
  // Strat aproape invizibil, mai lat, ca liniile să se poată atinge ușor.
  if (!map.getLayer(ROUTES_HIT_LAYER)) {
    map.addLayer({
      id: ROUTES_HIT_LAYER,
      type: "line",
      source: ROUTES_SOURCE,
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": "#000000", "line-width": 14, "line-opacity": 0.01 },
    });
  }
  if (!map.getLayer(STOPS_LAYER)) {
    map.addLayer({
      id: STOPS_LAYER,
      type: "circle",
      source: STOPS_SOURCE,
      paint: {
        "circle-radius": 4,
        "circle-color": "#ffffff",
        "circle-opacity": 1,
        "circle-stroke-color": "#0f172a",
        "circle-stroke-width": 1.5,
      },
    });
  }
  if (!map.getLayer(STOPS_HIT_LAYER)) {
    map.addLayer({
      id: STOPS_HIT_LAYER,
      type: "circle",
      source: STOPS_SOURCE,
      paint: { "circle-radius": 9, "circle-color": "#000000", "circle-opacity": 0.01 },
    });
  }
}

// Aceeași logică de decalare ca înainte: perpendicular pe traseu, în pixeli de
// ecran la zoom-ul curent, pentru liniile care împart același drum.
function toCoordinates(
  map: MapLibreMap,
  points: Array<[number, number]>,
  offsets: number[],
): Array<[number, number]> {
  const plain = (): Array<[number, number]> =>
    points.map(([lat, lon]) => [lon, lat]);
  if (!offsets.some((offset) => offset !== 0)) return plain();

  return points.map(([lat, lon], index) => {
    const offset = offsets[index] ?? 0;
    if (offset === 0) return [lon, lat];
    const previous = points[Math.max(index - 1, 0)];
    const next = points[Math.min(index + 1, points.length - 1)];
    const start = map.project([previous[1], previous[0]]);
    const end = map.project([next[1], next[0]]);
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const length = Math.hypot(dx, dy);
    if (length === 0) return [lon, lat];

    const current = map.project([lon, lat]);
    const shifted = map.unproject([
      current.x - (dy / length) * offset,
      current.y + (dx / length) * offset,
    ]);
    return Number.isFinite(shifted.lng) && Number.isFinite(shifted.lat)
      ? [shifted.lng, shifted.lat]
      : [lon, lat];
  });
}

function createEndpointElement(
  shortName: string,
  color: string,
  stopName: string,
) {
  const wrapper = document.createElement("div");
  wrapper.className = "network-route-endpoint-icon";
  wrapper.style.width = "34px";
  wrapper.style.height = "30px";
  wrapper.title = `Linia ${shortName} · ${stopName || "Capăt de traseu"}`;

  const label = document.createElement("span");
  label.className = "network-route-endpoint-label";
  label.textContent = shortName;
  label.setAttribute("role", "img");
  label.setAttribute(
    "aria-label",
    `Linia ${shortName}, capăt de traseu la ${stopName || "stație necunoscută"}`,
  );
  label.style.backgroundColor = "var(--card)";
  label.style.color = "var(--card-foreground)";
  label.style.borderColor = color;
  wrapper.appendChild(label);
  return wrapper;
}

export function NetworkMapCanvas({
  paths,
  offsets,
  stops,
  showEndpoints,
  fitMaxZoom,
  onToggleRoute,
  ariaLabel,
  className,
}: NetworkMapCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const maplibreRef = useRef<MapLibreModule | null>(null);
  const routesDataRef = useRef<RoutesData>(EMPTY_ROUTES);
  const stopsDataRef = useRef<StopsData>(EMPTY_STOPS);
  const onToggleRef = useRef(onToggleRoute);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  const [zoom, setZoom] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    onToggleRef.current = onToggleRoute;
  }, [onToggleRoute]);

  // Creează harta o singură dată. maplibre-gl se încarcă doar în browser.
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    let cancelled = false;
    let cleanup: (() => void) | undefined;

    void (async () => {
      try {
        const loaded = (await import("maplibre-gl")) as MapLibreModule & {
          default?: MapLibreModule;
        };
        if (cancelled) return;
        const maplibre = loaded.default ?? loaded;
        maplibreRef.current = maplibre;

        let dark = readIsDark(container);
        const instance = new maplibre.Map({
          container,
          style: dark ? STYLE_DARK : STYLE_LIGHT,
          center: DEFAULT_CENTER,
          zoom: DEFAULT_ZOOM,
          minZoom: MAP_MIN_ZOOM,
          maxZoom: MAP_MAX_ZOOM,
          dragRotate: false,
          pitchWithRotate: false,
          attributionControl: { customAttribution: ATTRIBUTION },
        });
        instance.touchZoomRotate.disableRotation();
        instance.addControl(
          new maplibre.NavigationControl({ showCompass: false }),
          "top-right",
        );

        const popup = new maplibre.Popup({
          closeButton: false,
          closeOnClick: false,
          offset: 12,
          maxWidth: "320px",
          className: "network-map-popup",
        });

        const queryHits = (point: PointLike) => {
          const layers = [STOPS_HIT_LAYER, ROUTES_HIT_LAYER].filter((id) =>
            instance.getLayer(id),
          );
          return layers.length
            ? instance.queryRenderedFeatures(point, { layers })
            : [];
        };

        instance.on("mousemove", (event) => {
          const hits = queryHits(event.point);
          const stop = hits.find((hit) => hit.layer.id === STOPS_HIT_LAYER);
          const route = hits.find((hit) => hit.layer.id === ROUTES_HIT_LAYER);
          instance.getCanvas().style.cursor = route && !stop ? "pointer" : "";
          const text = stop
            ? String(stop.properties?.name ?? "")
            : route
              ? String(route.properties?.label ?? "")
              : "";
          if (!text) {
            popup.remove();
            return;
          }
          const position =
            stop && stop.geometry.type === "Point"
              ? (stop.geometry.coordinates as [number, number])
              : event.lngLat;
          popup.setLngLat(position).setText(text).addTo(instance);
        });
        instance.on("mouseout", () => popup.remove());
        instance.on("click", (event) => {
          const hits = queryHits(event.point);
          if (hits.some((hit) => hit.layer.id === STOPS_HIT_LAYER)) return;
          const route = hits.find((hit) => hit.layer.id === ROUTES_HIT_LAYER);
          const routeId = route?.properties?.routeId;
          if (typeof routeId === "string") onToggleRef.current(routeId);
        });

        // Un stil nou (schimbarea temei) șterge straturile proprii, deci le refacem.
        instance.on("style.load", () => {
          installLayers(
            instance,
            routesDataRef.current,
            stopsDataRef.current,
          );
        });
        instance.on("zoomend", () => setZoom(instance.getZoom()));
        instance.on("error", (event) => {
          console.error("[map] Eroare MapLibre:", event.error ?? event);
        });

        const unsubscribeTheme = subscribeToTheme(container, () => {
          const next = readIsDark(container);
          if (next === dark) return;
          dark = next;
          instance.setStyle(next ? STYLE_DARK : STYLE_LIGHT);
        });

        cleanup = () => {
          unsubscribeTheme();
          popup.remove();
          instance.remove();
        };
        setMap(instance);
        setZoom(instance.getZoom());
      } catch (error) {
        console.error("[map] Harta nu a putut porni.", error);
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, []);

  // Traseele, cu decalajele calculate la zoom-ul curent.
  useEffect(() => {
    if (!map || zoom === null) return;
    const features: RouteFeature[] = paths.map((path) => ({
      type: "Feature",
      properties: {
        key: path.key,
        routeId: path.routeId,
        color: path.color,
        label: path.label,
      },
      geometry: {
        type: "LineString",
        coordinates: toCoordinates(
          map,
          path.points,
          offsets.get(path.key) ?? [],
        ),
      },
    }));
    const data: RoutesData = { type: "FeatureCollection", features };
    routesDataRef.current = data;
    map.getSource<GeoJSONSource>(ROUTES_SOURCE)?.setData(data);
  }, [map, zoom, paths, offsets]);

  // Stațiile liniilor selectate.
  useEffect(() => {
    if (!map) return;
    const data: StopsData = {
      type: "FeatureCollection",
      features: stops.map((stop) => ({
        type: "Feature",
        properties: { id: stop.id, name: stop.name },
        geometry: { type: "Point", coordinates: [stop.lon, stop.lat] },
      })),
    };
    stopsDataRef.current = data;
    map.getSource<GeoJSONSource>(STOPS_SOURCE)?.setData(data);
  }, [map, stops]);

  // Potrivește harta pe traseele vizibile.
  const fitPoints = useMemo(() => paths.flatMap((path) => path.points), [paths]);
  useEffect(() => {
    if (!map || fitPoints.length === 0) return;
    let west = Infinity;
    let south = Infinity;
    let east = -Infinity;
    let north = -Infinity;
    for (const [lat, lon] of fitPoints) {
      west = Math.min(west, lon);
      east = Math.max(east, lon);
      south = Math.min(south, lat);
      north = Math.max(north, lat);
    }
    if (![west, south, east, north].every(Number.isFinite)) return;
    map.fitBounds(
      [
        [west, south],
        [east, north],
      ],
      { padding: 40, maxZoom: fitMaxZoom, animate: false },
    );
  }, [map, fitPoints, fitMaxZoom]);

  // Marcajele cu numărul liniei la capetele traseelor.
  useEffect(() => {
    const maplibre = maplibreRef.current;
    if (!map || !maplibre || !showEndpoints) return;
    const markers = paths.flatMap((path) => {
      const start = path.points[0];
      const end = path.points[path.points.length - 1];
      if (!start || !end) return [];
      return [
        { point: start, stopName: path.startStopName },
        { point: end, stopName: path.endStopName },
      ].map(({ point, stopName }) =>
        new maplibre.Marker({
          element: createEndpointElement(path.shortName, path.color, stopName),
          anchor: "center",
        })
          .setLngLat([point[1], point[0]])
          .addTo(map),
      );
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [map, paths, showEndpoints]);

  return (
    <div className={`relative ${className ?? ""}`}>
      <div
        ref={containerRef}
        role="region"
        aria-label={ariaLabel}
        className="h-full w-full"
      />
      {failed && (
        <p className="absolute inset-0 grid place-items-center bg-card p-4 text-center text-sm text-muted-foreground">
          Harta nu poate fi afișată în acest browser (este necesar WebGL).
        </p>
      )}
    </div>
  );
}
