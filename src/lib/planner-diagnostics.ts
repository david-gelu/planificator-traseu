/**
 * Explică, în română, de ce o căutare nu a găsit variante. Se bazează pe date
 * simple din feed: zile cu curse, stații cu curse în raza de mers pe jos și ora.
 */

export interface DiagStop {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export interface DiagTrip {
  serviceId: string;
  stopIds: string[];
  stopTimes: number[];
}

export interface DiagRouting {
  stops: DiagStop[];
  trips: DiagTrip[];
  serviceDates: Record<string, string[]>;
}

export const WALK_RADIUS_METERS = 800;

function meters(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const toRadians = (value: number) => (value * Math.PI) / 180;
  const dLat = toRadians(b.lat - a.lat);
  const dLon = toRadians(b.lon - a.lon);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 12742000 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function clock(seconds: number) {
  const total = Math.round(seconds / 60);
  return `${String(Math.floor(total / 60) % 24).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function dateRo(date: string) {
  return `${date.slice(6, 8)}.${date.slice(4, 6)}.${date.slice(0, 4)}`;
}

/** Orele de plecare (sau de oprire) din stațiile din raza `radius`, în ziua `date`. */
function timesNear(
  routing: DiagRouting,
  place: { lat: number; lon: number },
  date: string,
  radius: number,
  /** La destinație contează și sosirile în capătul traseului. */
  includeLast: boolean,
) {
  const near = new Set(
    routing.stops.filter((stop) => meters(stop, place) <= radius).map((stop) => stop.id),
  );
  const active = new Set(
    Object.entries(routing.serviceDates)
      .filter(([, dates]) => dates.includes(date))
      .map(([id]) => id),
  );
  const times: number[] = [];
  for (const trip of routing.trips) {
    if (!active.has(trip.serviceId)) continue;
    trip.stopIds.forEach((id, index) => {
      if (near.has(id) && (includeLast || index < trip.stopIds.length - 1)) {
        times.push(trip.stopTimes[index]);
      }
    });
  }
  return times.sort((a, b) => a - b);
}

export function explainNoResults(input: {
  routing: DiagRouting;
  origin: DiagStop;
  destination: DiagStop;
  date: string;
  timeSeconds: number;
  mode: "depart-at" | "arrive-by";
}): string[] {
  const { routing, origin, destination, date, timeSeconds, mode } = input;
  const messages: string[] = [];

  if (origin.id === destination.id || meters(origin, destination) < 150) {
    return ["Plecarea și destinația sunt aceeași stație sau foarte apropiate. Alege o destinație mai îndepărtată."];
  }

  const hasService = Object.values(routing.serviceDates).some((dates) => dates.includes(date));
  if (!hasService) {
    const all = Object.values(routing.serviceDates).flat().sort();
    const range = all.length ? ` Feedul acoperă ${dateRo(all[0])} – ${dateRo(all[all.length - 1])}.` : "";
    return [`Nu există curse în feed pentru ${dateRo(date)}.${range}`];
  }

  const from = timesNear(routing, origin, date, WALK_RADIUS_METERS, false);
  const to = timesNear(routing, destination, date, WALK_RADIUS_METERS, true);
  if (!from.length) {
    messages.push(`În ziua ${dateRo(date)} nu pleacă niciun autobuz din stațiile aflate la sub ${WALK_RADIUS_METERS} m de plecare (${origin.name}).`);
  }
  if (!to.length) {
    messages.push(`În ziua ${dateRo(date)} nu oprește niciun autobuz în stațiile aflate la sub ${WALK_RADIUS_METERS} m de destinație (${destination.name}).`);
  }
  if (messages.length) return messages;

  if (mode === "depart-at" && !from.some((time) => time >= timeSeconds)) {
    messages.push(`După ${clock(timeSeconds)} nu mai pleacă autobuze din zona plecării (ultima plecare: ${clock(from[from.length - 1])}). Alege o oră mai devreme sau altă zi.`);
  } else if (mode === "arrive-by" && !to.some((time) => time <= timeSeconds)) {
    messages.push(`Înainte de ${clock(timeSeconds)} nu există curse în zona destinației (prima: ${clock(to[0])}). Alege o oră mai târziu.`);
  } else {
    messages.push("Există curse în ambele zone, dar nu am găsit o legătură în ora aleasă, cu cel mult 4 schimburi. Încearcă o altă oră sau stații apropiate.");
  }
  return messages;
}
