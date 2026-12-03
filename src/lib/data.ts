import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export interface GtfsRoute {
  id: string;
  shortName: string;
  name: string;
  color: string;
}

export interface GtfsStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface RoutingTrip {
  id: string;
  routeId: string;
  serviceId: string;
  headsign: string;
  directionId: number;
  shapeId: string;
  stopIds: string[];
  stopTimes: number[];
}

export interface RoutingPackage {
  stops: GtfsStop[];
  routes: GtfsRoute[];
  patterns: Array<{
    routeId: string;
    directionId: number;
    stopIds: string[];
    tripIds: string[];
  }>;
  trips: RoutingTrip[];
  shapes: Record<string, string>;
  lineStops: Record<string, string[]>;
  stopLines: Record<string, string[]>;
  pedestrianTransfers: Array<{
    fromStopId: string;
    toStopId: string;
    seconds: number;
  }>;
  serviceDates: Record<string, string[]>;
}

function manifest() {
  const path = join(process.cwd(), "public", "data", "manifest.json");
  return JSON.parse(readFileSync(path, "utf8")) as Record<string, string>;
}

function readManifestKey<T>(key: string): T {
  const filePath = manifest()[key];
  if (!filePath) throw new Error(`Lipsește cheia de date: ${key}`);
  return JSON.parse(
    readFileSync(join(process.cwd(), "public", filePath.replace(/^\//, "")), "utf8"),
  ) as T;
}

export function getRoutes() {
  return readManifestKey<GtfsRoute[]>("routes");
}

export function getStops() {
  return readManifestKey<GtfsStop[]>("stops");
}

export function getRoutingPackage() {
  return readManifestKey<RoutingPackage>("routing");
}

export function routeSlug(route: GtfsRoute) {
  return route.shortName
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function stopSlug(stop: GtfsStop) {
  return stop.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
