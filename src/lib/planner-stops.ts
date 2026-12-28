import type { GtfsStop } from "@/lib/data";

export type PlannerStopOption = {
  stop: GtfsStop;
  label: string;
};

function stopDistanceMeters(first: GtfsStop, second: GtfsStop) {
  return Math.hypot(
    (first.lat - second.lat) * 111000,
    (first.lon - second.lon) * 75000,
  );
}

export function createPlannerStopOptions(
  allStops: GtfsStop[],
  stopLines: Record<string, string[]>,
): PlannerStopOption[] {
  const groups: Array<{ nameKey: string; stops: GtfsStop[] }> = [];
  const lineCount = (stop: GtfsStop) => stopLines[stop.id]?.length ?? 0;
  // Zonele de stație (relation/…) nu au curse proprii: nu se pot alege ca plecare/destinație.
  const stops = allStops.filter((stop) => lineCount(stop) > 0);

  for (const stop of stops) {
    const nameKey = stop.name.trim().toLocaleLowerCase("ro") || stop.id;
    const group = groups.find(
      (candidate) =>
        candidate.nameKey === nameKey &&
        stopDistanceMeters(candidate.stops[0], stop) <= 500,
    );

    if (group) group.stops.push(stop);
    else groups.push({ nameKey, stops: [stop] });
  }

  const locationsPerName = new Map<string, number>();
  for (const group of groups) {
    locationsPerName.set(
      group.nameKey,
      (locationsPerName.get(group.nameKey) ?? 0) + 1,
    );
  }

  return groups.map((group) => {
    const stop = group.stops.reduce((best, candidate) =>
      lineCount(candidate) > lineCount(best) ? candidate : best,
    );
    const label = stop.name.trim();
    const hasMultipleLocations = (locationsPerName.get(group.nameKey) ?? 0) > 1;

    return {
      stop,
      label: hasMultipleLocations
        ? `${label} (${stop.lat.toFixed(3)}, ${stop.lon.toFixed(3)})`
        : label,
    };
  });
}
