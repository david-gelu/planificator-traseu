export type RoutePathGeometry = {
  key: string;
  routeId: string;
  points: Array<[number, number]>;
};

type RoutePointSample = {
  routeId: string;
  x: number;
  y: number;
  heading: number;
};

const CELL_SIZE_METERS = 20;
const MAX_SHARED_DISTANCE_METERS = 15;
const MAX_SHARED_ANGLE_RADIANS = (35 * Math.PI) / 180;
const MAX_TOTAL_OFFSET_PIXELS = 48;
export const OFFSET_PER_ROUTE_PIXELS = 8;

function projectToMeters([lat, lon]: [number, number]) {
  return {
    x: lon * 111_320 * Math.cos((lat * Math.PI) / 180),
    y: lat * 111_320,
  };
}

function getCanonicalHeading(points: Array<[number, number]>, index: number) {
  const start = projectToMeters(points[Math.max(index - 1, 0)]);
  const end = projectToMeters(points[Math.min(index + 1, points.length - 1)]);
  let dx = end.x - start.x;
  let dy = end.y - start.y;

  if (dx < 0 || (dx === 0 && dy < 0)) {
    dx = -dx;
    dy = -dy;
  }

  return Math.atan2(dy, dx);
}

function headingDifference(a: number, b: number) {
  const difference = Math.abs(a - b);
  return Math.min(difference, Math.PI - difference);
}

export function calculateSharedRouteOffsets(
  paths: RoutePathGeometry[],
  routeOrder: string[],
) {
  const samplesByPath = new Map<string, RoutePointSample[]>();
  const samplesByCell = new Map<string, RoutePointSample[]>();
  const routeRanks = new Map(
    routeOrder.map((routeId, index) => [routeId, index]),
  );

  paths.forEach((path) => {
    const samples = path.points.map((point, index) => {
      const { x, y } = projectToMeters(point);
      const sample = {
        routeId: path.routeId,
        x,
        y,
        heading: getCanonicalHeading(path.points, index),
      };
      const cell = `${Math.floor(x / CELL_SIZE_METERS)}:${Math.floor(y / CELL_SIZE_METERS)}`;
      const cellSamples = samplesByCell.get(cell) ?? [];
      cellSamples.push(sample);
      samplesByCell.set(cell, cellSamples);
      return sample;
    });

    samplesByPath.set(path.key, samples);
  });

  const offsets = new Map<string, number[]>();
  paths.forEach((path) => {
    const samples = samplesByPath.get(path.key) ?? [];
    const rawOffsets = samples.map((sample) => {
      const cellX = Math.floor(sample.x / CELL_SIZE_METERS);
      const cellY = Math.floor(sample.y / CELL_SIZE_METERS);
      const routeIds = new Set([sample.routeId]);

      for (let x = cellX - 1; x <= cellX + 1; x += 1) {
        for (let y = cellY - 1; y <= cellY + 1; y += 1) {
          for (const neighbor of samplesByCell.get(`${x}:${y}`) ?? []) {
            if (
              neighbor.routeId !== sample.routeId &&
              Math.hypot(neighbor.x - sample.x, neighbor.y - sample.y) <=
                MAX_SHARED_DISTANCE_METERS &&
              headingDifference(neighbor.heading, sample.heading) <=
                MAX_SHARED_ANGLE_RADIANS
            ) {
              routeIds.add(neighbor.routeId);
            }
          }
        }
      }

      if (routeIds.size < 2) return 0;
      const orderedRoutes = Array.from(routeIds).sort(
        (a, b) => (routeRanks.get(a) ?? 0) - (routeRanks.get(b) ?? 0),
      );
      const totalOffset = Math.min(
        (orderedRoutes.length - 1) * OFFSET_PER_ROUTE_PIXELS,
        MAX_TOTAL_OFFSET_PIXELS,
      );
      const spacing = totalOffset / (orderedRoutes.length - 1);
      const rank = orderedRoutes.indexOf(sample.routeId);
      return (rank - (orderedRoutes.length - 1) / 2) * spacing;
    });

    offsets.set(
      path.key,
      rawOffsets.map((offset, index) => {
        const previous = rawOffsets[Math.max(index - 1, 0)] ?? offset;
        const next =
          rawOffsets[Math.min(index + 1, rawOffsets.length - 1)] ?? offset;
        return (previous + 2 * offset + next) / 4;
      }),
    );
  });

  return offsets;
}
