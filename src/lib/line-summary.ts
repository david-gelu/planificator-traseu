import "server-only";
import {
  computeLineStats,
  describeLine,
  pickRepresentativeDates,
  type LineStats,
} from "./line-stats";
import { getRoutes, getRoutingPackage, getStops } from "./data";

let datesCache: ReturnType<typeof pickRepresentativeDates> | null = null;

/** Zile reprezentative, alese o singură dată la build, din feedul curent. */
export function getRepresentativeDates() {
  if (!datesCache) datesCache = pickRepresentativeDates(getRoutingPackage(), new Date());
  return datesCache;
}

function lookups() {
  const stopNames = new Map(getStops().map((stop) => [stop.id, stop.name]));
  const shortNames = new Map(getRoutes().map((route) => [route.id, route.shortName]));
  return {
    stopName: (id: string) => stopNames.get(id) ?? id,
    routeShortName: (id: string) => shortNames.get(id) ?? id,
  };
}

export function getLineSummary(routeId: string): {
  stats: LineStats;
  sentences: string[];
} | null {
  const route = getRoutes().find((item) => item.id === routeId);
  if (!route) return null;
  const stats = computeLineStats(
    getRoutingPackage(),
    routeId,
    getRepresentativeDates(),
    lookups(),
  );
  if (!stats.directions.length) return null;
  return { stats, sentences: describeLine(route.shortName, stats) };
}

export { lookups as getStatsLookups };
