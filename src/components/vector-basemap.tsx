"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";
import L from "leaflet";
import "@maplibre/maplibre-gl-leaflet";
import "maplibre-gl/dist/maplibre-gl.css";
import { useMap } from "react-leaflet";

// Stiluri vectoriale OpenFreeMap (fără cheie API, uz comercial permis).
const STYLE_LIGHT =
  process.env.NEXT_PUBLIC_MAP_STYLE_LIGHT ||
  "https://tiles.openfreemap.org/styles/positron";
const STYLE_DARK =
  process.env.NEXT_PUBLIC_MAP_STYLE_DARK ||
  "https://tiles.openfreemap.org/styles/dark";

// Fallback raster opțional, folosit doar dacă WebGL sau stilul vectorial nu pornesc.
// Nu seta aici tile.openstreetmap.org pentru producție cu reclame.
const RASTER_FALLBACK_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL;

// Atribuirea este obligatorie: OpenFreeMap, OpenMapTiles și OpenStreetMap.
const ATTRIBUTION =
  '<a href="https://openfreemap.org" target="_blank" rel="noopener noreferrer">OpenFreeMap</a> ' +
  '&copy; <a href="https://openmaptiles.org/" target="_blank" rel="noopener noreferrer">OpenMapTiles</a> ' +
  'Data from <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>';
const RASTER_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>';

type MaplibreMapLike = {
  setStyle: (style: string) => unknown;
  on: (
    type: "error",
    listener: (event: { error?: unknown }) => void,
  ) => unknown;
};
type MaplibreGlLayer = L.Layer & { getMaplibreMap: () => MaplibreMapLike };
type MaplibreFactory = (options: {
  style: string;
  attribution?: string;
}) => MaplibreGlLayer;

type Rgba = [number, number, number, number];

let probeContext: CanvasRenderingContext2D | null | undefined;

// Convertește orice culoare CSS (rgb, oklch, color(), lab...) în [r, g, b, a].
function toRgba(color: string): Rgba | null {
  if (probeContext === undefined) {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    probeContext = canvas.getContext("2d", { willReadFrequently: true });
  }
  const ctx = probeContext;
  if (!ctx) return null;
  ctx.clearRect(0, 0, 1, 1);
  ctx.fillStyle = "#010203";
  ctx.fillStyle = color;
  // O culoare invalidă lasă valoarea sentinelă neschimbată.
  if (ctx.fillStyle === "#010203") return null;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a];
}

function luminance([r, g, b]: Rgba) {
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

// Aceleași selectoare ca în CSS-ul temei întunecate.
const DARK_SELECTOR = '.dark, [data-theme="dark"]';

// Citește tema în contextul hărții, deci merge și când tema e pusă pe un wrapper,
// nu doar pe <html>.
function readIsDark(container: HTMLElement) {
  // 1. Selectoarele temei, pe orice strămoș al hărții.
  if (container.closest(DARK_SELECTOR)) return true;
  const styles = getComputedStyle(container);
  // 2. Tema întunecată setează color-scheme: dark (proprietate moștenită).
  if (styles.colorScheme.trim() === "dark") return true;
  // 3. Culoarea reală a fundalului temei, rezolvată în contextul hărții.
  const background = toRgba(styles.getPropertyValue("--background").trim());
  if (background && background[3] > 200) return luminance(background) < 0.4;
  // 4. Ultima soluție: culoarea textului (deschisă = temă întunecată).
  const text = toRgba(styles.color);
  return text ? luminance(text) > 0.6 : false;
}

function subscribeToTheme(container: HTMLElement, onChange: () => void) {
  let timer: number | undefined;
  const notify = () => {
    onChange();
    // Citește din nou după eventualele tranziții CSS ale temei.
    window.clearTimeout(timer);
    timer = window.setTimeout(onChange, 400);
  };
  const observer = new MutationObserver(notify);
  // Tema poate fi pusă pe orice strămoș (html, body sau un wrapper). Containerul
  // hărții nu e observat, fiindcă Leaflet îi schimbă clasele la fiecare pan/zoom.
  for (
    let element = container.parentElement;
    element;
    element = element.parentElement
  ) {
    observer.observe(element, { attributes: true });
  }
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", notify);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", notify);
    window.clearTimeout(timer);
  };
}

export function VectorBasemap() {
  const map = useMap();
  const container = map.getContainer();
  const subscribe = useCallback(
    (onChange: () => void) => subscribeToTheme(container, onChange),
    [container],
  );
  const getSnapshot = useCallback(() => readIsDark(container), [container]);
  const dark = useSyncExternalStore(subscribe, getSnapshot, () => false);
  const glRef = useRef<MaplibreGlLayer | null>(null);
  const darkRef = useRef(dark);
  const appliedStyleRef = useRef<string | null>(null);

  useEffect(() => {
    darkRef.current = dark;
  }, [dark]);

  // Creează stratul o singură dată per hartă.
  useEffect(() => {
    let layer: L.Layer | null = null;
    try {
      const factory = (L as unknown as { maplibreGL?: MaplibreFactory })
        .maplibreGL;
      if (!factory) {
        throw new Error("Pluginul maplibre-gl-leaflet nu este încărcat.");
      }
      const style = darkRef.current ? STYLE_DARK : STYLE_LIGHT;
      const gl = factory({ style, attribution: ATTRIBUTION });
      layer = gl;
      gl.addTo(map);
      glRef.current = gl;
      appliedStyleRef.current = style;
      // Erorile de încărcare a stilului (404, CORS, CSP) apar aici.
      gl.getMaplibreMap().on("error", (event) => {
        console.error("[basemap] Eroare MapLibre:", event.error ?? event);
      });
      if (process.env.NODE_ENV !== "production") {
        console.info("[basemap] stil la creare:", style);
      }
    } catch (error) {
      console.error("Harta vectorială nu a putut porni.", error);
      if (layer) {
        try {
          map.removeLayer(layer);
        } catch {
          // stratul nu apucase să fie adăugat
        }
      }
      layer = null;
      glRef.current = null;
      appliedStyleRef.current = null;
      if (RASTER_FALLBACK_URL) {
        layer = L.tileLayer(RASTER_FALLBACK_URL, {
          maxZoom: 19,
          attribution: RASTER_ATTRIBUTION,
        }).addTo(map);
      }
    }

    return () => {
      if (layer) map.removeLayer(layer);
      glRef.current = null;
      appliedStyleRef.current = null;
    };
  }, [map]);

  // Schimbă stilul când se schimbă tema, fără să recreeze harta.
  useEffect(() => {
    const next = dark ? STYLE_DARK : STYLE_LIGHT;
    if (!glRef.current || appliedStyleRef.current === next) return;
    appliedStyleRef.current = next;
    if (process.env.NODE_ENV !== "production") {
      console.info("[basemap] schimb stilul:", next);
    }
    glRef.current.getMaplibreMap().setStyle(next);
  }, [dark]);

  return null;
}