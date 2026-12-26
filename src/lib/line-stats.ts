/**
 * Statistici calculate din feedul GTFS pentru fiecare linie: capete de traseu,
 * durată, prima/ultima cursă pe tip de zi, intervale pe benzi orare, stații de
 * schimb. Modul pur (fără acces la fișiere), ca să poată fi testat ușor.
 */

export type DayType = "weekday" | "saturday" | "sunday";

export const DAY_TYPE_LABELS: Record<DayType, string> = {
  weekday: "Zile lucrătoare",
  saturday: "Sâmbătă",
  sunday: "Duminică",
};

export const BANDS = [
  { id: "morning", label: "Dimineața (06:00–09:00)", from: 6 * 3600, to: 9 * 3600 },
  { id: "midday", label: "Ziua (09:00–16:00)", from: 9 * 3600, to: 16 * 3600 },
  { id: "evening", label: "Seara (16:00–20:00)", from: 16 * 3600, to: 20 * 3600 },
  { id: "late", label: "Târziu (după 20:00)", from: 20 * 3600, to: 30 * 3600 },
] as const;

export type BandId = (typeof BANDS)[number]["id"];

export interface StatsTrip {
  routeId: string;
  serviceId: string;
  directionId: number;
  headsign: string;
  stopIds: string[];
  stopTimes: number[];
}

export interface StatsRouting {
  trips: StatsTrip[];
  serviceDates: Record<string, string[]>;
  stopLines: Record<string, string[]>;
}

export interface StatsLookups {
  stopName: (stopId: string) => string;
  routeShortName: (routeId: string) => string;
}

export interface BandStats {
  count: number;
  headwayMinutes: number | null;
}

export interface DayStats {
  count: number;
  first: number;
  last: number;
  bands: Record<BandId, BandStats>;
}

export interface DirectionStats {
  directionId: number;
  from: string;
  to: string;
  headsign: string;
  stopCount: number;
  durationMinutes: number | null;
  days: Record<DayType, DayStats | null>;
}

export interface LineStats {
  routeId: string;
  dates: Record<DayType, string | null>;
  directions: DirectionStats[];
  hubs: Array<{ name: string; otherLines: number }>;
  connections: Array<{ routeId: string; shortName: string; sharedStops: number }>;
}

type DateSets = Map<string, Set<string>>;
const dateSetCache = new WeakMap<object, DateSets>();

function dateSets(serviceDates: Record<string, string[]>): DateSets {
  let sets = dateSetCache.get(serviceDates);
  if (!sets) {
    sets = new Map(
      Object.entries(serviceDates).map(([id, dates]) => [id, new Set(dates)]),
    );
    dateSetCache.set(serviceDates, sets);
  }
  return sets;
}

function dayOfWeek(date: string) {
  return new Date(
    Date.UTC(
      Number(date.slice(0, 4)),
      Number(date.slice(4, 6)) - 1,
      Number(date.slice(6, 8)),
    ),
  ).getUTCDay();
}

function toGtfsDate(date: Date) {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}`;
}

/**
 * Alege câte o zi reprezentativă (lucrătoare, sâmbătă, duminică) din următoarele
 * 6 săptămâni de feed. Preferă ziua cu cele mai multe curse din întreaga rețea,
 * ca să evite sărbătorile cu program redus.
 */
export function pickRepresentativeDates(
  routing: Pick<StatsRouting, "trips" | "serviceDates">,
  today: Date,
): Record<DayType, string | null> {
  const tripsPerService = new Map<string, number>();
  for (const trip of routing.trips) {
    tripsPerService.set(
      trip.serviceId,
      (tripsPerService.get(trip.serviceId) ?? 0) + 1,
    );
  }
  const totals = new Map<string, number>();
  for (const [serviceId, dates] of Object.entries(routing.serviceDates)) {
    const count = tripsPerService.get(serviceId) ?? 0;
    for (const date of dates) totals.set(date, (totals.get(date) ?? 0) + count);
  }

  const all = Array.from(totals.keys()).sort();
  if (!all.length) return { weekday: null, saturday: null, sunday: null };
  const todayKey = toGtfsDate(today);
  let start = all.findIndex((date) => date >= todayKey);
  if (start === -1) start = Math.max(0, all.length - 42);
  const window = all.slice(start, start + 42);

  const best = (predicate: (dow: number) => boolean) => {
    let result: string | null = null;
    let max = -1;
    for (const date of window) {
      if (!predicate(dayOfWeek(date))) continue;
      const total = totals.get(date) ?? 0;
      if (total > max) {
        max = total;
        result = date;
      }
    }
    return result;
  };

  return {
    weekday: best((dow) => dow >= 1 && dow <= 5),
    saturday: best((dow) => dow === 6),
    sunday: best((dow) => dow === 0),
  };
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function dayStats(departures: number[]): DayStats | null {
  if (!departures.length) return null;
  const sorted = [...departures].sort((a, b) => a - b);
  const bands = {} as Record<BandId, BandStats>;
  for (const band of BANDS) {
    const inBand = sorted.filter((time) => time >= band.from && time < band.to);
    const gaps: number[] = [];
    for (let i = 1; i < inBand.length; i += 1) {
      gaps.push((inBand[i] - inBand[i - 1]) / 60);
    }
    const gap = median(gaps);
    bands[band.id] = {
      count: inBand.length,
      headwayMinutes: gap === null ? null : Math.max(1, Math.round(gap)),
    };
  }
  return {
    count: sorted.length,
    first: sorted[0],
    last: sorted[sorted.length - 1],
    bands,
  };
}

export function computeLineStats(
  routing: StatsRouting,
  routeId: string,
  dates: Record<DayType, string | null>,
  lookups: StatsLookups,
): LineStats {
  const sets = dateSets(routing.serviceDates);
  const trips = routing.trips.filter((trip) => trip.routeId === routeId);
  const directionIds = Array.from(
    new Set(trips.map((trip) => trip.directionId)),
  ).sort((a, b) => a - b);

  const referenceStops = new Set<string>();
  const directions: DirectionStats[] = directionIds.map((directionId) => {
    const directionTrips = trips.filter((trip) => trip.directionId === directionId);

    // Varianta cea mai frecventă de traseu este cea de referință.
    const bySignature = new Map<string, StatsTrip[]>();
    for (const trip of directionTrips) {
      const key = trip.stopIds.join(">");
      const list = bySignature.get(key);
      if (list) list.push(trip);
      else bySignature.set(key, [trip]);
    }
    const referenceGroup = Array.from(bySignature.values()).sort(
      (a, b) => b.length - a.length || b[0].stopIds.length - a[0].stopIds.length,
    )[0];
    const reference = referenceGroup[0];
    for (const id of reference.stopIds) referenceStops.add(id);

    const duration = median(
      referenceGroup.map(
        (trip) => (trip.stopTimes[trip.stopTimes.length - 1] - trip.stopTimes[0]) / 60,
      ),
    );

    const days = {} as Record<DayType, DayStats | null>;
    for (const type of Object.keys(DAY_TYPE_LABELS) as DayType[]) {
      const date = dates[type];
      days[type] = date
        ? dayStats(
            directionTrips
              .filter((trip) => sets.get(trip.serviceId)?.has(date))
              .map((trip) => trip.stopTimes[0]),
          )
        : null;
    }

    return {
      directionId,
      from: lookups.stopName(reference.stopIds[0]),
      to: lookups.stopName(reference.stopIds[reference.stopIds.length - 1]),
      headsign: reference.headsign,
      stopCount: reference.stopIds.length,
      durationMinutes: duration === null ? null : Math.max(1, Math.round(duration)),
      days,
    };
  });

  // Peroanele cu același nume formează o singură stație pentru pasager: liniile se
  // adună pe nume, nu pe ID de peron.
  const linesByName = new Map<string, Set<string>>();
  for (const [stopId, lines] of Object.entries(routing.stopLines)) {
    const name = lookups.stopName(stopId);
    const set = linesByName.get(name) ?? new Set<string>();
    for (const line of lines) set.add(line);
    linesByName.set(name, set);
  }
  const hubByName = new Map<string, number>();
  const shared = new Map<string, Set<string>>();
  for (const stopId of referenceStops) {
    const name = lookups.stopName(stopId);
    const others = Array.from(linesByName.get(name) ?? []).filter((id) => id !== routeId);
    hubByName.set(name, others.length);
    for (const other of others) {
      const names = shared.get(other) ?? new Set<string>();
      names.add(name);
      shared.set(other, names);
    }
  }

  return {
    routeId,
    dates,
    directions,
    hubs: Array.from(hubByName.entries())
      .filter(([, otherLines]) => otherLines > 0)
      .map(([name, otherLines]) => ({ name, otherLines }))
      .sort((a, b) => b.otherLines - a.otherLines || a.name.localeCompare(b.name, "ro"))
      .slice(0, 4),
    connections: Array.from(shared.entries())
      .map(([id, names]) => ({
        routeId: id,
        shortName: lookups.routeShortName(id),
        sharedStops: names.size,
      }))
      .sort(
        (a, b) =>
          b.sharedStops - a.sharedStops ||
          a.shortName.localeCompare(b.shortName, "ro", { numeric: true }),
      )
      .slice(0, 6),
  };
}

// ---------- formatare în limba română ----------

export function formatClock(seconds: number) {
  const totalMinutes = Math.round(seconds / 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function afterMidnight(seconds: number) {
  return seconds >= 24 * 3600;
}

export function ro(n: number, one: string, many: string, manyDe: string) {
  if (n === 1) return `${n} ${one}`;
  const mod100 = n % 100;
  return mod100 === 0 || mod100 >= 20 ? `${n} de ${manyDe}` : `${n} ${many}`;
}

export const minutesText = (n: number) => ro(n, "minut", "minute", "minute");
export const tripsText = (n: number) => ro(n, "cursă", "curse", "curse");
export const stopsText = (n: number) => ro(n, "stație", "stații", "stații");

function lastDepartureText(seconds: number) {
  return afterMidnight(seconds)
    ? `${formatClock(seconds)} (după miezul nopții)`
    : formatClock(seconds);
}

export function formatDateRo(date: string) {
  return `${date.slice(6, 8)}.${date.slice(4, 6)}.${date.slice(0, 4)}`;
}

function sameDay(a: DayStats | null, b: DayStats | null) {
  return !!a && !!b && a.first === b.first && a.last === b.last && a.count === b.count;
}

/** Propoziții descriptive, derivate exclusiv din datele feedului. */
export function describeLine(shortName: string, stats: LineStats): string[] {
  const sentences: string[] = [];
  const [first, second] = stats.directions;
  if (!first) return sentences;

  if (first.from === first.to && !second) {
    sentences.push(`Linia ${shortName} este circulară: pornește și se termină la ${first.from}.`);
  } else if (second && second.from === first.to && second.to === first.from) {
    sentences.push(
      `Linia ${shortName} circulă între ${first.from} și ${first.to}, pe ambele sensuri.`,
    );
  } else if (second) {
    sentences.push(
      `Linia ${shortName} are două sensuri: ${first.from} → ${first.to} și ${second.from} → ${second.to}.`,
    );
  } else {
    sentences.push(
      `Linia ${shortName} circulă într-un singur sens, de la ${first.from} la ${first.to}.`,
    );
  }

  const duration =
    first.durationMinutes === null
      ? ""
      : `, iar o cursă durează în jur de ${minutesText(first.durationMinutes)}`;
  sentences.push(`Traseul de referință are ${stopsText(first.stopCount)}${duration}.`);

  const { weekday, saturday, sunday } = first.days;
  const describeDay = (label: string, day: DayStats) =>
    day.count <= 2
      ? `${label} circulă ${tripsText(day.count)}, la ${formatClock(day.first)}${day.count > 1 ? ` și ${lastDepartureText(day.last)}` : ""}, din ${first.from}.`
      : `${label}, prima plecare din ${first.from} este la ${formatClock(day.first)}, iar ultima la ${lastDepartureText(day.last)} (${tripsText(day.count)} pe sens).`;

  if (weekday) sentences.push(describeDay("În zilele lucrătoare", weekday));
  else if (stats.dates.weekday) sentences.push("În zilele lucrătoare linia nu circulă, conform feedului.");

  if (sameDay(saturday, sunday) && saturday) {
    sentences.push(describeDay("Sâmbăta și duminica", saturday));
  } else {
    if (saturday) sentences.push(describeDay("Sâmbăta", saturday));
    else if (stats.dates.saturday) sentences.push("Sâmbăta linia nu circulă, conform feedului.");
    if (sunday) sentences.push(describeDay("Duminica", sunday));
    else if (stats.dates.sunday) sentences.push("Duminica linia nu circulă, conform feedului.");
  }

  if (weekday && weekday.count > 2) {
    const values = (
      [
        ["morning", "dimineața"],
        ["midday", "în timpul zilei"],
        ["evening", "seara"],
      ] as const
    ).flatMap(([id, label]) => {
      const minutes = weekday.bands[id].headwayMinutes;
      return minutes === null ? [] : [{ label, minutes }];
    });
    if (values.length > 1 && values.every((item) => item.minutes === values[0].minutes)) {
      sentences.push(
        `În zilele lucrătoare, o cursă pleacă la aproximativ ${minutesText(values[0].minutes)} pe tot parcursul zilei.`,
      );
    } else if (values.length) {
      const parts = values.map((item) => `${minutesText(item.minutes)} ${item.label}`);
      const listed =
        parts.length > 1
          ? `${parts.slice(0, -1).join(", ")} și ${parts[parts.length - 1]}`
          : parts[0];
      sentences.push(
        `În zilele lucrătoare, intervalul dintre curse este de aproximativ ${listed}.`,
      );
    }
  }

  if (stats.hubs.length) {
    sentences.push(
      `Stații de schimb importante: ${stats.hubs
        .map((hub) => `${hub.name} (${ro(hub.otherLines, "altă linie", "alte linii", "alte linii")})`)
        .join(", ")}.`,
    );
  }
  return sentences;
}
