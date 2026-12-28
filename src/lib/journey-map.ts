/**
 * Elemente desenate pe hartă pentru o căutare de călătorie: plecarea, destinația,
 * urcările/coborârile și porțiunile parcurse pe jos. Modul pur, fără React.
 */

export interface PlaceLike {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export type HighlightKind = "origin" | "destination" | "board" | "alight";

export interface MapHighlight {
  id: string;
  kind: HighlightKind;
  lat: number;
  lon: number;
  label: string;
}

export interface LegLike {
  type: "walk" | "wait" | "ride";
  fromStopId: string;
  toStopId: string;
  route?: { shortName?: string } | null;
}

export interface JourneyOverlay {
  highlights: MapHighlight[];
  /** Linii punctate [lat, lon] pentru porțiunile pe jos. */
  walkLines: Array<Array<[number, number]>>;
}

const ORIGIN = "__origin__";
const DESTINATION = "__destination__";

export function buildJourneyOverlay(
  legs: LegLike[] | undefined,
  stopsById: ReadonlyMap<string, PlaceLike>,
  origin: PlaceLike | null,
  destination: PlaceLike | null,
): JourneyOverlay {
  const highlights: MapHighlight[] = [];
  const walkLines: JourneyOverlay["walkLines"] = [];
  if (origin) {
    highlights.push({
      id: `origin:${origin.id}`,
      kind: "origin",
      lat: origin.lat,
      lon: origin.lon,
      label: `Plecare: ${origin.name}`,
    });
  }
  if (destination) {
    highlights.push({
      id: `destination:${destination.id}`,
      kind: "destination",
      lat: destination.lat,
      lon: destination.lon,
      label: `Destinație: ${destination.name}`,
    });
  }

  const point = (stopId: string): PlaceLike | undefined => {
    if (stopId === ORIGIN) return origin ?? undefined;
    if (stopId === DESTINATION) return destination ?? undefined;
    return stopsById.get(stopId);
  };

  const seen = new Set<string>();
  for (const leg of legs ?? []) {
    const from = point(leg.fromStopId);
    const to = point(leg.toStopId);
    if (leg.type === "walk" && from && to) {
      walkLines.push([
        [from.lat, from.lon],
        [to.lat, to.lon],
      ]);
    }
    if (leg.type !== "ride") continue;
    const line = leg.route?.shortName ? `linia ${leg.route.shortName}` : "autobuz";
    if (from) {
      const id = `board:${from.id}:${line}`;
      if (!seen.has(id)) {
        seen.add(id);
        highlights.push({ id, kind: "board", lat: from.lat, lon: from.lon, label: `Urci în ${from.name} (${line})` });
      }
    }
    if (to) {
      const id = `alight:${to.id}:${line}`;
      if (!seen.has(id)) {
        seen.add(id);
        highlights.push({ id, kind: "alight", lat: to.lat, lon: to.lon, label: `Cobori în ${to.name} (${line})` });
      }
    }
  }
  return { highlights, walkLines };
}
