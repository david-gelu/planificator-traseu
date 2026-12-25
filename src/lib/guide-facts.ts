import type { StatsRouting, StatsTrip } from "./line-stats";

/**
 * Fapte calculate din feed pentru ghiduri: conexiuni între stații, stații după
 * nume, noduri de transfer, tipul de program într-o anumită zi.
 */

export interface FactStop {
  id: string;
  name: string;
}

export interface FactRoute {
  id: string;
  shortName: string;
}

export interface Connection {
  routeId: string;
  shortName: string;
  minutes: number;
  first: number;
  last: number;
  trips: number;
}

function median(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

export function stopIdsByName(stops: FactStop[], names: string[]) {
  const wanted = new Set(names.map((name) => name.toLowerCase()));
  return new Set(stops.filter((stop) => wanted.has(stop.name.toLowerCase())).map((stop) => stop.id));
}

function activeOn(routing: StatsRouting, date: string | null) {
  const sets = new Map(Object.entries(routing.serviceDates).map(([id, dates]) => [id, new Set(dates)]));
  return (trip: StatsTrip) => (date ? sets.get(trip.serviceId)?.has(date) ?? false : true);
}

/**
 * Liniile directe de la o stație din `fromIds` la una din `toIds` (în ordinea
 * traseului), cu durata mediană și prima/ultima plecare din stația de origine
 * în ziua `date`.
 */
export function directConnections(
  routing: StatsRouting,
  routes: FactRoute[],
  fromIds: Set<string>,
  toIds: Set<string>,
  date: string | null,
): Connection[] {
  const isActive = activeOn(routing, date);
  const shortNames = new Map(routes.map((route) => [route.id, route.shortName]));
  const byRoute = new Map<string, { minutes: number[]; departures: number[] }>();

  for (const trip of routing.trips) {
    const from = trip.stopIds.findIndex((id) => fromIds.has(id));
    if (from === -1) continue;
    const to = trip.stopIds.findIndex((id, index) => index > from && toIds.has(id));
    if (to === -1) continue;
    const entry = byRoute.get(trip.routeId) ?? { minutes: [], departures: [] };
    entry.minutes.push((trip.stopTimes[to] - trip.stopTimes[from]) / 60);
    if (isActive(trip)) entry.departures.push(trip.stopTimes[from]);
    byRoute.set(trip.routeId, entry);
  }

  return Array.from(byRoute.entries())
    .filter(([, entry]) => entry.departures.length > 0)
    .map(([routeId, entry]) => ({
      routeId,
      shortName: shortNames.get(routeId) ?? routeId,
      minutes: Math.max(1, Math.round(median(entry.minutes))),
      first: Math.min(...entry.departures),
      last: Math.max(...entry.departures),
      trips: entry.departures.length,
    }))
    .sort((a, b) => a.minutes - b.minutes || a.shortName.localeCompare(b.shortName, "ro", { numeric: true }));
}

export function linesAtStopNames(
  routing: StatsRouting,
  routes: FactRoute[],
  stops: FactStop[],
  names: string[],
) {
  const ids = stopIdsByName(stops, names);
  const lines = new Set<string>();
  for (const id of ids) for (const line of routing.stopLines[id] ?? []) lines.add(line);
  const shortNames = new Map(routes.map((route) => [route.id, route.shortName]));
  return Array.from(lines)
    .map((id) => shortNames.get(id) ?? id)
    .sort((a, b) => a.localeCompare(b, "ro", { numeric: true }));
}

export function topInterchanges(
  routing: StatsRouting,
  routes: FactRoute[],
  stops: FactStop[],
  limit = 10,
) {
  const shortNames = new Map(routes.map((route) => [route.id, route.shortName]));
  const byName = new Map<string, Set<string>>();
  for (const stop of stops) {
    const set = byName.get(stop.name) ?? new Set<string>();
    for (const line of routing.stopLines[stop.id] ?? []) set.add(line);
    byName.set(stop.name, set);
  }
  return Array.from(byName.entries())
    .map(([name, lines]) => ({
      name,
      lines: Array.from(lines)
        .map((id) => shortNames.get(id) ?? id)
        .sort((a, b) => a.localeCompare(b, "ro", { numeric: true })),
    }))
    .sort((a, b) => b.lines.length - a.lines.length || a.name.localeCompare(b.name, "ro"))
    .slice(0, limit);
}

export function tripsActiveOn(routing: StatsRouting, date: string) {
  const isActive = activeOn(routing, date);
  return routing.trips.reduce((count, trip) => count + (isActive(trip) ? 1 : 0), 0);
}

export type ProgramKind = "zi lucrătoare" | "sâmbătă" | "duminică" | "diferit" | "fără curse";

export function classifyDate(
  routing: StatsRouting,
  date: string,
  reference: { weekday: string | null; saturday: string | null; sunday: string | null },
): { kind: ProgramKind; trips: number } {
  const trips = tripsActiveOn(routing, date);
  if (trips === 0) return { kind: "fără curse", trips };
  const entries: Array<[ProgramKind, string | null]> = [
    ["zi lucrătoare", reference.weekday],
    ["sâmbătă", reference.saturday],
    ["duminică", reference.sunday],
  ];
  for (const [kind, refDate] of entries) {
    if (refDate && tripsActiveOn(routing, refDate) === trips) return { kind, trips };
  }
  return { kind: "diferit", trips };
}

export interface StopLineSchedule {
  routeId: string;
  shortName: string;
  first: number;
  last: number;
  count: number;
}

/**
 * Plecările dintr-o stație în ziua `date`, pe linii. Cursele care doar sosesc
 * în stație (ultima stație a traseului) nu se numără.
 */
export function stopSchedule(
  routing: StatsRouting,
  routes: FactRoute[],
  stopIds: Set<string>,
  date: string | null,
): StopLineSchedule[] {
  const isActive = activeOn(routing, date);
  const shortNames = new Map(routes.map((route) => [route.id, route.shortName]));
  const byRoute = new Map<string, number[]>();
  for (const trip of routing.trips) {
    if (!isActive(trip)) continue;
    const index = trip.stopIds.findIndex((id) => stopIds.has(id));
    if (index === -1 || (index === trip.stopIds.length - 1 && trip.stopIds.length > 1)) continue;
    const list = byRoute.get(trip.routeId) ?? [];
    list.push(trip.stopTimes[index]);
    byRoute.set(trip.routeId, list);
  }
  return Array.from(byRoute.entries())
    .map(([routeId, times]) => ({
      routeId,
      shortName: shortNames.get(routeId) ?? routeId,
      first: Math.min(...times),
      last: Math.max(...times),
      count: times.length,
    }))
    .sort((a, b) => a.shortName.localeCompare(b.shortName, "ro", { numeric: true }));
}
