import type { GtfsRoute, RoutingPackage } from "@/lib/data";

export type MapPattern = {
  stopIds: string[];
  headsign: string;
  geometries: string[];
};

export type MapDirection = {
  id: number;
  patterns: MapPattern[];
};

export type MapRoute = GtfsRoute & {
  directions: MapDirection[];
};

export function createMapRoutes(
  routes: GtfsRoute[],
  routing: RoutingPackage,
): MapRoute[] {
  const tripById = new Map(routing.trips.map((trip) => [trip.id, trip]));

  return routes.map((route) => {
    const patterns = routing.patterns.filter(
      (pattern) => pattern.routeId === route.id,
    );
    const directionIds = Array.from(
      new Set(patterns.map((pattern) => pattern.directionId)),
    );

    return {
      ...route,
      directions: directionIds.map((directionId) => ({
        id: directionId,
        patterns: patterns
          .filter((pattern) => pattern.directionId === directionId)
          .map((pattern) => {
            const trips = pattern.tripIds
              .map((tripId) => tripById.get(tripId))
              .filter((trip) => trip !== undefined);
            const shapeIds = Array.from(
              new Set(trips.map((trip) => trip.shapeId).filter(Boolean)),
            );

            return {
              stopIds: pattern.stopIds,
              headsign: trips.find((trip) => trip.headsign)?.headsign ?? "",
              geometries: shapeIds
                .map((shapeId) => routing.shapes[shapeId])
                .filter((geometry): geometry is string => Boolean(geometry)),
            };
          }),
      })),
    };
  });
}
