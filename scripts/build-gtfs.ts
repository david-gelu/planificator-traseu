import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import AdmZip from "adm-zip";

type CsvRow = Record<string, string>;

const DEFAULT_GTFS_URL =
  "https://github.com/szjozsef/osm2gtfs/raw/refs/heads/master/output/gtfs/ro-ratbv.zip";
const HASHED_DATA_FILE =
  /^(routes|stops|shapes|line-stops|stop-lines|feed-info|routing)\.[a-f0-9]{12}\.json$/;

export function removeUnusedHashedDataFiles(
  outputDir: string,
  manifest: Record<string, string>,
) {
  const currentFiles = new Set(
    Object.values(manifest).map((filePath) => filePath.slice(filePath.lastIndexOf("/") + 1)),
  );
  let removed = 0;

  for (const entry of readdirSync(outputDir, { withFileTypes: true })) {
    if (
      entry.isFile() &&
      HASHED_DATA_FILE.test(entry.name) &&
      !currentFiles.has(entry.name)
    ) {
      unlinkSync(join(outputDir, entry.name));
      removed += 1;
    }
  }

  return removed;
}

export function parseGtfsTime(value: string): number {
  const [hours = "0", minutes = "0", seconds = "0"] = value.trim().split(":");
  return Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
}

export function formatGtfsTime(seconds: number): string {
  const normalized = seconds >= 0 ? seconds : 0;
  const hours = Math.floor(normalized / 3600);
  const minutes = Math.floor((normalized % 3600) / 60);
  const secs = normalized % 60;
  return [hours, minutes, secs].map((part) => String(part).padStart(2, "0")).join(":");
}

export function parseCsv(text: string): CsvRow[] {
  const lines = text.replace(/^\uFEFF/, "").split(/\r?\n/).filter((line) => line.trim());
  if (lines.length === 0) return [];
  const parseLine = (line: string) => {
    const cells: string[] = [];
    let current = "";
    let quoted = false;
    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];
      if (char === '"') {
        if (quoted && line[index + 1] === '"') {
          current += '"';
          index += 1;
        } else {
          quoted = !quoted;
        }
      } else if (char === "," && !quoted) {
        cells.push(current);
        current = "";
      } else {
        current += char;
      }
    }
    cells.push(current);
    return cells;
  };
  const headers = parseLine(lines[0]).map((header) => header.trim());
  return lines.slice(1).map((line) => {
    const values = parseLine(line);
    return Object.fromEntries(headers.map((header, index) => [header, values[index]?.trim() ?? ""]));
  });
}

export function haversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
) {
  const earthRadius = 6371000;
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * earthRadius * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function encodePolyline(points: Array<[number, number]>): string {
  let previousLat = 0;
  let previousLon = 0;
  let encoded = "";
  for (const [lat, lon] of points) {
    const lat5 = Math.round(lat * 1e5);
    const lon5 = Math.round(lon * 1e5);
    for (const value of [lat5 - previousLat, lon5 - previousLon]) {
      let current = value < 0 ? ~(value << 1) : value << 1;
      while (current >= 0x20) {
        encoded += String.fromCharCode((0x20 | (current & 0x1f)) + 63);
        current >>= 5;
      }
      encoded += String.fromCharCode(current + 63);
    }
    previousLat = lat5;
    previousLon = lon5;
  }
  return encoded;
}

function miniFeed(): Map<string, string> {
  return new Map([
    ["routes.txt", `route_id,agency_id,route_short_name,route_long_name,route_type,route_color
4,,4,Centru - Bartolomeu,3,0057A8
5,,5,Centru - Tractorul,3,E3001B
`],
    ["stops.txt", `stop_id,stop_name,stop_lat,stop_lon
s1,Centru,45.6427,25.5887
s2,Teatrul,45.6468,25.6121
s3,Memorial,45.6512,25.6208
s4,Bartolomeu,45.6605,25.6075
s5,Tractorul,45.6554,25.6292
s6,Gara,45.6545,25.6087
s7,Astra,45.6481,25.6152
s8,Saturn,45.6402,25.5748
`],
    ["trips.txt", `route_id,service_id,trip_id,trip_headsign,direction_id,shape_id
4,weekday,t4-1,Bartolomeu,0,p4
4,weekday,t4-2,Centru,1,p4b
5,weekday,t5-1,Tractorul,0,p5
5,weekday,t5-2,Centru,1,p5b
`],
    ["stop_times.txt", `trip_id,arrival_time,departure_time,stop_id,stop_sequence
t4-1,06:00:00,06:00:00,s1,1
t4-1,06:08:00,06:08:00,s2,2
t4-1,06:15:00,06:15:00,s3,3
t4-1,06:24:00,06:24:00,s4,4
t4-2,06:30:00,06:30:00,s4,1
t4-2,06:38:00,06:38:00,s3,2
t4-2,06:44:00,06:44:00,s2,3
t4-2,06:52:00,06:52:00,s1,4
t5-1,06:10:00,06:10:00,s1,1
t5-1,06:18:00,06:18:00,s6,2
t5-1,06:27:00,06:27:00,s5,3
t5-2,06:35:00,06:35:00,s5,1
t5-2,06:44:00,06:44:00,s6,2
t5-2,06:52:00,06:52:00,s1,3
`],
    ["calendar.txt", `service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date
weekday,1,1,1,1,1,0,0,20260101,20261231
`],
    ["calendar_dates.txt", `service_id,date,exception_type
weekday,20261225,2
`],
    ["shapes.txt", `shape_id,shape_pt_lat,shape_pt_lon,shape_pt_sequence
p4,45.6427,25.5887,1
p4,45.6468,25.6121,2
p4,45.6512,25.6208,3
p4,45.6605,25.6075,4
p4b,45.6605,25.6075,1
p4b,45.6512,25.6208,2
p4b,45.6468,25.6121,3
p4b,45.6427,25.5887,4
p5,45.6427,25.5887,1
p5,45.6545,25.6087,2
p5,45.6554,25.6292,3
p5b,45.6554,25.6292,1
p5b,45.6545,25.6087,2
p5b,45.6427,25.5887,3
`],
    ["feed_info.txt", `feed_publisher_name,feed_publisher_url,feed_lang,feed_start_date,feed_end_date,feed_version
Date comunitare neoficiale,https://www.transit.land/feeds/f-ratbv~ro,ro,20260101,20261231,mini-test-1
`],
  ]);
}

async function loadFeed(): Promise<{
  files: Map<string, string>;
  source: string;
  lastModified: string | null;
}> {
  const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const localZip = join(projectRoot, "data", "gtfs", "ratbv.zip");

  const downloadFeed = async (url: string) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Nu pot descărca GTFS_URL: HTTP ${response.status}`);
    const zip = new AdmZip(Buffer.from(await response.arrayBuffer()));
    return {
      files: new Map(zip.getEntries().filter((entry) => !entry.isDirectory).map((entry) => [entry.entryName, zip.readAsText(entry)])),
      source: url,
      lastModified: response.headers.get("last-modified")
        ? new Date(response.headers.get("last-modified")!).toISOString()
        : null,
    };
  };

  if (process.env.GTFS_URL) {
    return downloadFeed(process.env.GTFS_URL);
  }

  if (existsSync(localZip)) {
    const zip = new AdmZip(localZip);
    return {
      files: new Map(zip.getEntries().filter((entry) => !entry.isDirectory).map((entry) => [entry.entryName, zip.readAsText(entry)])),
      source: localZip,
      lastModified: statSync(localZip).mtime.toISOString(),
    };
  }

  if (process.env.GTFS_USE_MINI_FEED === "true") {
    return {
      files: miniFeed(),
      source: "mini-feed fictiv inclus în scripts/build-gtfs.ts",
      lastModified: null,
    };
  }

  return downloadFeed(DEFAULT_GTFS_URL);
}

function activeWeekdays(calendar: CsvRow[], date: string): boolean {
  const dateObject = new Date(`${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}T12:00:00Z`);
  if (Number.isNaN(dateObject.getTime())) return false;
  const weekdayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const dayName = weekdayNames[dateObject.getUTCDay()];
  const row = calendar.find((item) => item.start_date <= date && item.end_date >= date);
  return row ? row[dayName] === "1" : false;
}

async function main() {
  const { files, source, lastModified } = await loadFeed();
  const required = ["routes.txt", "stops.txt", "trips.txt", "stop_times.txt"];
  const missing = required.filter((file) => !files.has(file));
  if (missing.length) throw new Error(`Fișiere GTFS lipsă: ${missing.join(", ")}`);

  const routes = parseCsv(files.get("routes.txt")!);
  const stops = parseCsv(files.get("stops.txt")!);
  const trips = parseCsv(files.get("trips.txt")!);
  const stopTimes = parseCsv(files.get("stop_times.txt")!);
  const shapes = parseCsv(files.get("shapes.txt") ?? "");
  const calendar = parseCsv(files.get("calendar.txt") ?? "");
  const calendarDates = parseCsv(files.get("calendar_dates.txt") ?? "");
  const feedInfoRows = parseCsv(files.get("feed_info.txt") ?? "");

  const warnings: string[] = [];
  const stopsWithoutCoordinates = stops.filter(
    (stop) =>
      !stop.stop_lat ||
      !stop.stop_lon ||
      !Number.isFinite(Number(stop.stop_lat)) ||
      !Number.isFinite(Number(stop.stop_lon)),
  ).length;
  if (stopsWithoutCoordinates) warnings.push(`${stopsWithoutCoordinates} stații fără coordonate`);

  const tripStopCounts = new Set(stopTimes.map((stopTime) => stopTime.trip_id));
  const tripsWithoutStopTimes = trips.filter((trip) => !tripStopCounts.has(trip.trip_id)).length;
  if (tripsWithoutStopTimes) warnings.push(`${tripsWithoutStopTimes} curse fără stop_times`);

  const today = new Date();
  const todayString = `${today.getUTCFullYear()}${String(today.getUTCMonth() + 1).padStart(2, "0")}${String(today.getUTCDate()).padStart(2, "0")}`;
  const expired = calendar.every((row) => row.end_date && row.end_date < todayString);
  if (calendar.length && expired) warnings.push("calendarul GTFS este expirat");

  const stopList = stops.map((stop) => ({
    id: stop.stop_id,
    name: stop.stop_name,
    lat: Number(stop.stop_lat),
    lon: Number(stop.stop_lon),
  }));
  const routeList = routes.map((route) => ({
    id: route.route_id,
    shortName: route.route_short_name,
    name: route.route_long_name,
    color: route.route_color ? `#${route.route_color}` : "#075985",
  }));

  const stopTimesByTrip = new Map<string, CsvRow[]>();
  stopTimes.forEach((stopTime) => {
    const list = stopTimesByTrip.get(stopTime.trip_id) ?? [];
    list.push(stopTime);
    stopTimesByTrip.set(stopTime.trip_id, list);
  });

  const patterns = new Map<string, { routeId: string; directionId: number; stopIds: string[]; tripIds: string[] }>();
  const routingTrips = trips.map((trip) => {
    const ordered = (stopTimesByTrip.get(trip.trip_id) ?? []).sort(
      (a, b) => Number(a.stop_sequence) - Number(b.stop_sequence),
    );
    const stopIds = ordered.map((stopTime) => stopTime.stop_id);
    const key = `${trip.route_id}|${trip.direction_id}|${stopIds.join(">")}`;
    const pattern = patterns.get(key) ?? {
      routeId: trip.route_id,
      directionId: Number(trip.direction_id || 0),
      stopIds,
      tripIds: [],
    };
    pattern.tripIds.push(trip.trip_id);
    patterns.set(key, pattern);
    return {
      id: trip.trip_id,
      routeId: trip.route_id,
      serviceId: trip.service_id,
      headsign: trip.trip_headsign,
      directionId: Number(trip.direction_id || 0),
      shapeId: trip.shape_id,
      stopIds,
      stopTimes: ordered.map((stopTime) => parseGtfsTime(stopTime.departure_time || stopTime.arrival_time)),
    };
  });

  const serviceDates = new Map<string, string[]>();
  if (calendar.length) {
    const allDates = new Set<string>();
    calendar.forEach((row) => {
      let cursor = row.start_date;
      while (cursor <= row.end_date) {
        allDates.add(cursor);
        const dateObject = new Date(`${cursor.slice(0, 4)}-${cursor.slice(4, 6)}-${cursor.slice(6, 8)}T12:00:00Z`);
        dateObject.setUTCDate(dateObject.getUTCDate() + 1);
        cursor = `${dateObject.getUTCFullYear()}${String(dateObject.getUTCMonth() + 1).padStart(2, "0")}${String(dateObject.getUTCDate()).padStart(2, "0")}`;
        if (allDates.size > 3660) break;
      }
    });
    allDates.forEach((date) => {
      calendar.forEach((row) => {
        if (activeWeekdays([row], date)) {
          const list = serviceDates.get(row.service_id) ?? [];
          list.push(date);
          serviceDates.set(row.service_id, list);
        }
      });
    });
  }
  calendarDates.forEach((exception) => {
    const list = serviceDates.get(exception.service_id) ?? [];
    if (exception.exception_type === "1" && !list.includes(exception.date)) list.push(exception.date);
    if (exception.exception_type === "2") {
      serviceDates.set(exception.service_id, list.filter((date) => date !== exception.date));
    } else {
      serviceDates.set(exception.service_id, list);
    }
  });

  const pedestrianTransfers: Array<{ fromStopId: string; toStopId: string; seconds: number }> = [];
  for (let i = 0; i < stopList.length; i += 1) {
    for (let j = i + 1; j < stopList.length; j += 1) {
      if (!stopList[i].lat || !stopList[i].lon || !stopList[j].lat || !stopList[j].lon) continue;
      const distance = haversineMeters(stopList[i].lat, stopList[i].lon, stopList[j].lat, stopList[j].lon);
      if (distance * 1.3 <= 300) {
        const seconds = Math.ceil((distance * 1.3) / 1.2);
        pedestrianTransfers.push({ fromStopId: stopList[i].id, toStopId: stopList[j].id, seconds });
        pedestrianTransfers.push({ fromStopId: stopList[j].id, toStopId: stopList[i].id, seconds });
      }
    }
  }

  const shapeList: Record<string, string> = {};
  const shapeIds = new Set(shapes.map((shape) => shape.shape_id));
  shapeIds.forEach((shapeId) => {
    const points = shapes
      .filter((shape) => shape.shape_id === shapeId)
      .sort((a, b) => Number(a.shape_pt_sequence) - Number(b.shape_pt_sequence))
      .map((shape) => [Number(shape.shape_pt_lat), Number(shape.shape_pt_lon)] as [number, number]);
    shapeList[shapeId] = encodePolyline(points);
  });

  const lineStops = new Map<string, Set<string>>();
  routingTrips.forEach((trip) => {
    const set = lineStops.get(trip.routeId) ?? new Set();
    trip.stopIds.forEach((stopId) => set.add(stopId));
    lineStops.set(trip.routeId, set);
  });
  const stopLines = new Map<string, Set<string>>();
  lineStops.forEach((ids, routeId) => ids.forEach((stopId) => {
    const set = stopLines.get(stopId) ?? new Set();
    set.add(routeId);
    stopLines.set(stopId, set);
  }));

  const routingPackage = {
    stops: stopList,
    routes: routeList,
    patterns: Array.from(patterns.values()),
    trips: routingTrips,
    pedestrianTransfers,
    serviceDates: Object.fromEntries(serviceDates),
    shapes: shapeList,
    lineStops: Object.fromEntries(Array.from(lineStops, ([key, value]) => [key, Array.from(value)])),
    stopLines: Object.fromEntries(Array.from(stopLines, ([key, value]) => [key, Array.from(value)])),
  };

  const feedInfo = {
    source,
    publisher: feedInfoRows[0]?.feed_publisher_name ?? "Sursă neconfirmată",
    publisherUrl: feedInfoRows[0]?.feed_publisher_url ?? null,
    language: feedInfoRows[0]?.feed_lang ?? "ro",
    startDate: feedInfoRows[0]?.feed_start_date ?? null,
    endDate: feedInfoRows[0]?.feed_end_date ?? null,
    version: feedInfoRows[0]?.feed_version ?? "fără versiune",
    lastModified,
  };

  const routingJson = JSON.stringify(routingPackage);
  const routingSize = Buffer.byteLength(routingJson);
  const compressedRoutingSize = gzipSync(routingJson).byteLength;
  console.log(`Sursa GTFS: ${source}`);
  console.log(`Feed: ${feedInfo.publisher} (${feedInfo.version})`);
  console.log(`Rute: ${routeList.length}, stații: ${stopList.length}, curse: ${routingTrips.length}`);
  console.log(`Pachet rutare necomprimat: ${(routingSize / 1024).toFixed(1)} KB`);
  console.log(`Pachet rutare gzip: ${(compressedRoutingSize / 1024).toFixed(1)} KB`);
  warnings.forEach((warning) => console.warn(`ATENȚIONARE: ${warning}`));
  if (compressedRoutingSize > 1.5 * 1024 * 1024) {
    throw new Error("Pachetul de rutare depășește 1,5 MB comprimat cu gzip");
  }
  if (!routeList.length || !stopList.length || !routingTrips.length) {
    throw new Error("Feed GTFS invalid: lipsesc rute, stații sau curse");
  }

  const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
  const outputDir = join(projectRoot, "public", "data");
  mkdirSync(outputDir, { recursive: true });

  const manifest: Record<string, string> = {};
  const writeHashed = (baseName: string, value: unknown) => {
    const json = JSON.stringify(value);
    const hash = createHash("sha256").update(json).digest("hex").slice(0, 12);
    const fileName = `${baseName}.${hash}.json`;
    writeFileSync(join(outputDir, fileName), json);
    manifest[baseName] = `/data/${fileName}`;
  };

  writeHashed("routes", routeList);
  writeHashed("stops", stopList);
  writeHashed("shapes", shapeList);
  writeHashed("line-stops", routingPackage.lineStops);
  writeHashed("stop-lines", routingPackage.stopLines);
  writeHashed("feed-info", feedInfo);
  writeHashed("routing", routingPackage);
  writeFileSync(join(outputDir, "manifest.json"), JSON.stringify(manifest));

  const removedFiles = removeUnusedHashedDataFiles(outputDir, manifest);
  console.log(`Fișiere GTFS cu hash nefolosite eliminate: ${removedFiles}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
