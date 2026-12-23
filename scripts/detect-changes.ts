import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Detectează ce s-a schimbat între două build-uri de date și scrie intrări
 * în `data/changes.json`, afișate pe pagina /alerte.
 *
 * Se rulează DUPĂ `build:gtfs` și `build:worker` (vezi workflow-ul GitHub):
 *   corepack yarn detect:changes
 *
 * Starea anterioară este păstrată în `data/change-state.json` (versionat în git).
 * La prima rulare (fără stare) se scrie doar baseline-ul, fără alerte.
 */

export type ChangeType = "route" | "traseu" | "program" | "raptor" | "manifest";

export interface ChangeEntry {
  id: string;
  type: ChangeType;
  detectedAt: string;
  title: string;
  details: string[];
  /** `shortName` al liniilor afectate (gol = toată rețeaua). */
  lines: string[];
}

export interface RouteFingerprint {
  shortName: string;
  name: string;
  /** Hash peste stațiile și geometria fiecărui sens (traseul). */
  pathHash: string;
  /** Hash peste orele de plecare/sosire ale curselor (programul). */
  programHash: string;
}

export interface Snapshot {
  version: 1;
  manifestHash: string;
  /** cheie din manifest -> fișier cu hash (ex. routing -> /data/routing.abc.json) */
  manifestFiles: Record<string, string>;
  raptorHash: string;
  /** Hash peste zilele active ale fiecărui service_id (calendar + excepții). */
  calendarHash: string;
  routes: Record<string, RouteFingerprint>;
}

interface RouteInput {
  id: string;
  shortName: string;
  name: string;
}

interface TripInput {
  routeId: string;
  serviceId: string;
  directionId: number;
  shapeId: string;
  stopIds: string[];
  stopTimes: number[];
}

interface RoutingInput {
  trips: TripInput[];
  shapes: Record<string, string>;
  serviceDates: Record<string, string[]>;
}

/**
 * Dacă e `false`, o schimbare care atinge DOAR `feed-info` (versiune/dată de
 * publicare) nu produce alertă: feedul comunitar își schimbă versiunea la
 * fiecare regenerare, deci ar apărea o „alertă” zilnic fără modificări reale.
 */
export const ALERT_ON_FEED_INFO_ONLY = false;

/** Intrări păstrate în istoric; cele mai vechi sunt eliminate. */
export const MAX_ENTRIES = 200;

const MAX_DETAIL_LINES = 12;

function sha(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 12);
}

export function buildSnapshot(input: {
  routes: RouteInput[];
  routing: RoutingInput;
  manifestJson: string;
  manifest: Record<string, string>;
  raptorSource: string;
}): Snapshot {
  const { routes, routing, manifest } = input;

  const tripsByRoute = new Map<string, TripInput[]>();
  for (const trip of routing.trips) {
    const list = tripsByRoute.get(trip.routeId);
    if (list) list.push(trip);
    else tripsByRoute.set(trip.routeId, [trip]);
  }

  const fingerprints: Record<string, RouteFingerprint> = {};
  for (const route of routes) {
    const trips = tripsByRoute.get(route.id) ?? [];
    // ID-urile curselor nu intră în hash: contează conținutul, nu etichetele.
    const path = Array.from(
      new Set(
        trips.map(
          (trip) =>
            `${trip.directionId}|${trip.stopIds.join(">")}|${routing.shapes[trip.shapeId] ?? ""}`,
        ),
      ),
    ).sort();
    const program = trips
      .map(
        (trip) =>
          `${trip.directionId}|${trip.serviceId}|${trip.stopTimes.join(",")}`,
      )
      .sort();

    fingerprints[route.id] = {
      shortName: route.shortName,
      name: route.name,
      pathHash: sha(path),
      programHash: sha(program),
    };
  }

  const calendar = Object.keys(routing.serviceDates)
    .sort()
    .map((serviceId) => [serviceId, [...routing.serviceDates[serviceId]].sort()]);

  return {
    version: 1,
    manifestHash: sha(input.manifestJson),
    manifestFiles: { ...manifest },
    raptorHash: sha(input.raptorSource),
    calendarHash: sha(calendar),
    routes: fingerprints,
  };
}

function label(fingerprint: Pick<RouteFingerprint, "shortName" | "name">) {
  return `Linia ${fingerprint.shortName} (${fingerprint.name})`;
}

function cap(lines: string[]): string[] {
  if (lines.length <= MAX_DETAIL_LINES) return lines;
  return [
    ...lines.slice(0, MAX_DETAIL_LINES),
    `… și încă ${lines.length - MAX_DETAIL_LINES}`,
  ];
}

function entry(
  type: ChangeType,
  detectedAt: string,
  title: string,
  details: string[],
  lines: string[],
  fingerprint: unknown,
): ChangeEntry {
  return {
    id: `${detectedAt.slice(0, 10)}-${type}-${sha(fingerprint).slice(0, 8)}`,
    type,
    detectedAt,
    title,
    details: cap(details),
    lines: Array.from(new Set(lines)).sort((a, b) =>
      a.localeCompare(b, "ro", { numeric: true }),
    ),
  };
}

export function diffSnapshots(
  previous: Snapshot,
  next: Snapshot,
  detectedAt: string,
): ChangeEntry[] {
  const entries: ChangeEntry[] = [];

  // 1. Rute: adăugate, eliminate, redenumite.
  const routeLines: string[] = [];
  const routeAffected: string[] = [];
  for (const [id, current] of Object.entries(next.routes)) {
    const before = previous.routes[id];
    if (!before) {
      routeLines.push(`Linie nouă: ${label(current)}`);
      routeAffected.push(current.shortName);
    } else if (before.shortName !== current.shortName || before.name !== current.name) {
      routeLines.push(`${label(before)} a devenit ${label(current)}`);
      routeAffected.push(current.shortName);
    }
  }
  for (const [id, before] of Object.entries(previous.routes)) {
    if (!next.routes[id]) {
      routeLines.push(`Linie eliminată: ${label(before)}`);
      routeAffected.push(before.shortName);
    }
  }
  if (routeLines.length) {
    entries.push(
      entry("route", detectedAt, "Linii modificate în feed", routeLines, routeAffected, routeLines),
    );
  }

  // 2. Traseu și 3. Program (doar pentru liniile care există și înainte, și acum).
  const pathLines: string[] = [];
  const pathAffected: string[] = [];
  const programLines: string[] = [];
  const programAffected: string[] = [];
  for (const [id, current] of Object.entries(next.routes)) {
    const before = previous.routes[id];
    if (!before) continue;
    if (before.pathHash !== current.pathHash) {
      pathLines.push(`${label(current)}: traseul sau stațiile s-au schimbat`);
      pathAffected.push(current.shortName);
    }
    if (before.programHash !== current.programHash) {
      programLines.push(`${label(current)}: orele de circulație s-au schimbat`);
      programAffected.push(current.shortName);
    }
  }
  if (pathLines.length) {
    entries.push(
      entry("traseu", detectedAt, "Trasee modificate", pathLines, pathAffected, pathLines),
    );
  }
  if (programLines.length) {
    entries.push(
      entry("program", detectedAt, "Program modificat", programLines, programAffected, programLines),
    );
  } else if (previous.calendarHash !== next.calendarHash) {
    // Orele sunt la fel, dar s-au schimbat zilele în care circulă cursele
    // (ex. sărbători legale, vacanță, intervale noi de valabilitate).
    entries.push(
      entry(
        "program",
        detectedAt,
        "Calendarul de circulație s-a modificat",
        ["Zilele în care circulă cursele s-au schimbat (de ex. sărbători sau intervale de valabilitate)."],
        [],
        next.calendarHash,
      ),
    );
  }

  // 4. raptor.js (algoritmul de planificare din browser).
  if (previous.raptorHash !== next.raptorHash) {
    entries.push(
      entry(
        "raptor",
        detectedAt,
        "Algoritmul de planificare a fost actualizat",
        [
          "Fișierul raptor.js s-a schimbat; variantele de călătorie afișate de planificator pot diferi față de înainte.",
        ],
        [],
        next.raptorHash,
      ),
    );
  }

  // 5. manifest.json (indexul fișierelor de date).
  if (previous.manifestHash !== next.manifestHash) {
    const changedKeys = Array.from(
      new Set([
        ...Object.keys(previous.manifestFiles),
        ...Object.keys(next.manifestFiles),
      ]),
    )
      .filter((key) => previous.manifestFiles[key] !== next.manifestFiles[key])
      .sort();
    const onlyFeedInfo = changedKeys.length > 0 && changedKeys.every((key) => key === "feed-info");

    if (!onlyFeedInfo || ALERT_ON_FEED_INFO_ONLY) {
      entries.push(
        entry(
          "manifest",
          detectedAt,
          "Pachetul de date a fost actualizat",
          [
            changedKeys.length
              ? `Fișiere de date reîncărcate: ${changedKeys.join(", ")}.`
              : "Manifestul de date s-a schimbat.",
          ],
          [],
          next.manifestHash,
        ),
      );
    }
  }

  return entries;
}

export function mergeEntries(
  existing: ChangeEntry[],
  added: ChangeEntry[],
  limit = MAX_ENTRIES,
): ChangeEntry[] {
  const seen = new Set(existing.map((item) => item.id));
  const fresh = added.filter((item) => !seen.has(item.id));
  return [...fresh, ...existing].slice(0, limit);
}

function readJson<T>(path: string): T | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const dataDir = join(root, "public", "data");
  const statePath = join(root, "data", "change-state.json");
  const changesPath = join(root, "data", "changes.json");
  const raptorPath = join(root, "public", "workers", "raptor.js");

  if (!existsSync(raptorPath)) {
    throw new Error("Lipsește public/workers/raptor.js; rulează mai întâi build:worker.");
  }

  const manifestJson = readFileSync(join(dataDir, "manifest.json"), "utf8");
  const manifest = JSON.parse(manifestJson) as Record<string, string>;
  const readData = <T>(key: string) =>
    JSON.parse(
      readFileSync(join(root, "public", manifest[key].replace(/^\//, "")), "utf8"),
    ) as T;

  const next = buildSnapshot({
    routes: readData<RouteInput[]>("routes"),
    routing: readData<RoutingInput>("routing"),
    manifestJson,
    manifest,
    raptorSource: readFileSync(raptorPath, "utf8"),
  });

  const previous = readJson<Snapshot>(statePath);
  const existing = readJson<ChangeEntry[]>(changesPath) ?? [];
  mkdirSync(dirname(statePath), { recursive: true });

  if (!previous) {
    writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);
    if (!existsSync(changesPath)) writeFileSync(changesPath, "[]\n");
    console.log("Stare inițială salvată (baseline); nu s-au generat alerte.");
    return;
  }

  const detectedAt = new Date().toISOString();
  const added = diffSnapshots(previous, next, detectedAt);
  const merged = mergeEntries(existing, added);

  writeFileSync(changesPath, `${JSON.stringify(merged, null, 2)}\n`);
  writeFileSync(statePath, `${JSON.stringify(next, null, 2)}\n`);

  if (!added.length) {
    console.log("Nicio modificare detectată.");
    return;
  }
  console.log(`Modificări detectate: ${added.length}`);
  for (const item of added) console.log(`- [${item.type}] ${item.title}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
