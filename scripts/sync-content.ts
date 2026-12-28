import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Ține sincronizat stratul editorial cu feedul GTFS. Se rulează după
 * `detect:changes` (vezi workflow-ul GitHub):
 *   corepack yarn sync:content
 *
 * - creează o intrare pentru fiecare linie nouă în `data/line-notes.json`;
 * - când se schimbă traseul / programul / numele unei linii, notița ei este
 *   marcată `needsReview` și ascunsă pe site până o recitești;
 * - scrie `data/CONTENT-TODO.md` cu ce mai ai de scris sau de revizuit.
 */

export interface RouteInput {
  id: string;
  shortName: string;
  name: string;
}

export interface TripInput {
  routeId: string;
  directionId: number;
  stopIds: string[];
}

export interface ChangeInput {
  id: string;
  type: string;
  detectedAt: string;
  lines: string[];
}

export interface LineNote {
  shortName: string;
  name: string;
  /** Textul tău, 100–150 de cuvinte. Apare pe site doar dacă `reviewed` e true. */
  text: string;
  reviewed: boolean;
  needsReview: boolean;
  reviewReason: string | null;
  changedAt: string | null;
  priority: boolean;
  removed: boolean;
  hints: { from: string; to: string; hubs: string[] };
}

export interface NotesFile {
  version: 1;
  notes: Record<string, LineNote>;
}

export interface ContentState {
  processedChangeIds: string[];
}

export interface TodoItem {
  line: string;
  routeId: string;
  kind: "de scris" | "de revizuit";
  priority: boolean;
  reason: string;
}

export const PRIORITY_LINES = 12;
export const HUB_STOPS = 12;

export interface StopNote {
  text: string;
  reviewed: boolean;
  lines: number;
}

export interface StopNotesFile {
  version: 1;
  notes: Record<string, StopNote>;
}

/** Notițe pentru stațiile-nod (după nume), fără a șterge ce ai scris deja. */
export function syncStopNotes(
  existing: StopNotesFile | null,
  hubs: Array<{ name: string; lines: number }>,
): { file: StopNotesFile; todo: TodoItem[] } {
  const notes: Record<string, StopNote> = { ...(existing?.notes ?? {}) };
  for (const hub of hubs) {
    const previous = notes[hub.name] as StopNote | undefined;
    notes[hub.name] = { text: "", reviewed: false, ...previous, lines: hub.lines };
  }
  const todo: TodoItem[] = hubs
    .filter((hub) => !notes[hub.name].reviewed || !notes[hub.name].text.trim())
    .map((hub) => ({
      line: `Stația ${hub.name}`,
      routeId: "",
      kind: "de scris" as const,
      priority: true,
      reason: `nod de transfer cu ${hub.lines} linii, de scris`,
    }));
  return { file: { version: 1, notes }, todo };
}

export function topHubs(
  stops: Array<{ id: string; name: string }>,
  stopLines: Record<string, string[]>,
  limit = HUB_STOPS,
) {
  const byName = new Map<string, Set<string>>();
  for (const stop of stops) {
    const set = byName.get(stop.name) ?? new Set<string>();
    for (const line of stopLines[stop.id] ?? []) set.add(line);
    byName.set(stop.name, set);
  }
  return Array.from(byName.entries())
    .map(([name, set]) => ({ name, lines: set.size }))
    .sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name, "ro"))
    .slice(0, limit);
}
const REVIEW_TYPES = new Set(["route", "traseu", "program"]);

export function pickPriority(trips: TripInput[], limit = PRIORITY_LINES) {
  const counts = new Map<string, number>();
  for (const trip of trips) counts.set(trip.routeId, (counts.get(trip.routeId) ?? 0) + 1);
  return new Set(
    Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ro", { numeric: true }))
      .slice(0, limit)
      .map(([id]) => id),
  );
}

function hintsFor(
  routeId: string,
  trips: TripInput[],
  stopName: (id: string) => string,
  stopLineCount: (id: string) => number,
): LineNote["hints"] {
  const own = trips.filter((trip) => trip.routeId === routeId);
  const reference = own.find((trip) => trip.directionId === 0) ?? own[0];
  if (!reference) return { from: "", to: "", hubs: [] };
  const hubs = Array.from(new Set(reference.stopIds))
    .map((id) => ({ name: stopName(id), lines: stopLineCount(id) }))
    .sort((a, b) => b.lines - a.lines || a.name.localeCompare(b.name, "ro"))
    .filter((item, index, all) => all.findIndex((other) => other.name === item.name) === index)
    .slice(0, 3)
    .map((item) => item.name);
  return {
    from: stopName(reference.stopIds[0]),
    to: stopName(reference.stopIds[reference.stopIds.length - 1]),
    hubs,
  };
}

export function syncNotes(input: {
  existing: NotesFile | null;
  state: ContentState | null;
  routes: RouteInput[];
  trips: TripInput[];
  changes: ChangeInput[];
  stopName: (id: string) => string;
  stopLineCount: (id: string) => number;
}): { notes: NotesFile; state: ContentState; todo: TodoItem[] } {
  const priority = pickPriority(input.trips);
  const notes: Record<string, LineNote> = { ...(input.existing?.notes ?? {}) };
  const routeIds = new Set(input.routes.map((route) => route.id));
  const idByShortName = new Map(input.routes.map((route) => [route.shortName, route.id]));

  for (const route of input.routes) {
    const previous = notes[route.id] as LineNote | undefined;
    const defaults = {
      text: "",
      reviewed: false,
      needsReview: false,
      reviewReason: null,
      changedAt: null,
    };
    notes[route.id] = {
      ...defaults,
      ...previous,
      shortName: route.shortName,
      name: route.name,
      priority: priority.has(route.id),
      removed: false,
      hints: hintsFor(route.id, input.trips, input.stopName, input.stopLineCount),
    };
  }
  for (const [id, note] of Object.entries(notes)) {
    if (!routeIds.has(id)) notes[id] = { ...note, removed: true };
  }

  const firstRun = !input.state;
  const processed = new Set(input.state?.processedChangeIds ?? []);
  const ordered = [...input.changes].sort(
    (a, b) => Date.parse(a.detectedAt) - Date.parse(b.detectedAt),
  );
  for (const change of ordered) {
    if (processed.has(change.id)) continue;
    processed.add(change.id);
    if (firstRun || !REVIEW_TYPES.has(change.type)) continue;
    for (const shortName of change.lines) {
      const id = idByShortName.get(shortName);
      if (!id || !notes[id]) continue;
      const reason =
        change.type === "traseu"
          ? "traseul sau stațiile s-au schimbat"
          : change.type === "program"
            ? "programul s-a schimbat"
            : "linia a fost adăugată sau redenumită";
      notes[id] = {
        ...notes[id],
        needsReview: notes[id].text.trim() !== "" || notes[id].needsReview,
        reviewReason: reason,
        changedAt: change.detectedAt,
      };
    }
  }

  const todo: TodoItem[] = [];
  for (const [id, note] of Object.entries(notes)) {
    if (note.removed) continue;
    if (note.needsReview) {
      todo.push({
        line: `Linia ${note.shortName}`,
        routeId: id,
        kind: "de revizuit",
        priority: note.priority,
        reason: `${note.reviewReason ?? "date schimbate"}; notița este ascunsă până o confirmi (needsReview: false)`,
      });
    } else if (!note.reviewed || !note.text.trim()) {
      todo.push({
        line: `Linia ${note.shortName}`,
        routeId: id,
        kind: "de scris",
        priority: note.priority,
        reason: note.text.trim()
          ? "text scris, dar nemarcat reviewed: true"
          : "de scris",
      });
    }
  }
  todo.sort(
    (a, b) =>
      Number(b.priority) - Number(a.priority) ||
      a.kind.localeCompare(b.kind, "ro") ||
      a.line.localeCompare(b.line, "ro", { numeric: true }),
  );

  return {
    notes: { version: 1, notes },
    state: { processedChangeIds: Array.from(processed).slice(-500) },
    todo,
  };
}

export function todoMarkdown(todo: TodoItem[], notes: NotesFile) {
  const lines = [
    "# Conținut de scris sau de revizuit",
    "",
    "Generat automat de `yarn sync:content`. Editează `data/line-notes.json`:",
    "scrie `text` (100–150 de cuvinte, în cuvintele tale), apoi pune `reviewed: true`.",
    "După o schimbare de traseu/program, recitește notița și pune `needsReview: false`.",
    "",
  ];
  const optional = todo.filter((item) => item.kind === "de scris" && !item.priority);
  const listed = todo.filter((item) => !optional.includes(item));
  for (const kind of ["de revizuit", "de scris"] as const) {
    const items = listed.filter((item) => item.kind === kind);
    if (!items.length) continue;
    lines.push(`## ${kind[0].toUpperCase()}${kind.slice(1)} (${items.length})`, "");
    for (const item of items) {
      const hint = notes.notes[item.routeId]?.hints;
      const extra = hint?.from ? ` — ${hint.from} → ${hint.to}` : "";
      lines.push(
        `- ${item.priority ? "**" : ""}${item.line}${item.priority ? "** (prioritară)" : ""}${extra}: ${item.reason}`,
      );
    }
    lines.push("");
  }
  if (optional.length) {
    lines.push(
      `Alte ${optional.length} linii nu au text editorial; este opțional, pagina lor are oricum rezumatul calculat din date.`,
      "",
    );
  }
  return `${lines.join("\n")}\n`;
}

function readJson<T>(path: string): T | null {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : null;
}

function main() {
  const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const manifest = JSON.parse(
    readFileSync(join(root, "public", "data", "manifest.json"), "utf8"),
  ) as Record<string, string>;
  const routing = JSON.parse(
    readFileSync(join(root, "public", manifest.routing.replace(/^\//, "")), "utf8"),
  ) as {
    routes: RouteInput[];
    stops: Array<{ id: string; name: string }>;
    trips: TripInput[];
    stopLines: Record<string, string[]>;
  };
  const names = new Map(routing.stops.map((stop) => [stop.id, stop.name]));

  const notesPath = join(root, "data", "line-notes.json");
  const statePath = join(root, "data", "content-state.json");
  const result = syncNotes({
    existing: readJson<NotesFile>(notesPath),
    state: readJson<ContentState>(statePath),
    routes: routing.routes,
    trips: routing.trips,
    changes: readJson<ChangeInput[]>(join(root, "data", "changes.json")) ?? [],
    stopName: (id) => names.get(id) ?? id,
    stopLineCount: (id) => routing.stopLines[id]?.length ?? 0,
  });

  const stopNotesPath = join(root, "data", "stop-notes.json");
  const stops = syncStopNotes(
    readJson<StopNotesFile>(stopNotesPath),
    topHubs(routing.stops, routing.stopLines),
  );
  result.todo.push(...stops.todo);
  writeFileSync(stopNotesPath, `${JSON.stringify(stops.file, null, 2)}\n`);

  writeFileSync(notesPath, `${JSON.stringify(result.notes, null, 2)}\n`);
  writeFileSync(statePath, `${JSON.stringify(result.state, null, 2)}\n`);
  writeFileSync(join(root, "data", "CONTENT-TODO.md"), todoMarkdown(result.todo, result.notes));

  const review = result.todo.filter((item) => item.kind === "de revizuit").length;
  console.log(
    `Notițe: ${Object.keys(result.notes.notes).length} linii, ${result.todo.length} de făcut (${review} de revizuit).`,
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
