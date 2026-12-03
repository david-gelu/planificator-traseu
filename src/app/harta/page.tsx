import { getRoutingPackage, getRoutes, getStops } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { NetworkMapLoader } from "@/components/network-map-loader";

export const metadata = pageMetadata({
  title: "Harta rețelei RATBV",
  description: "Vizualizează liniile și stațiile RATBV pe hartă.",
  path: "/harta",
});

export default function MapPage() {
  const routes = getRoutes();
  const routing = getRoutingPackage();
  const tripById = new Map(routing.trips.map((trip) => [trip.id, trip]));
  const mapRoutes = routes.map((route) => {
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

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Harta rețelei</h1>
      <NetworkMapLoader routes={mapRoutes} stops={getStops()} />
    </div>
  );
}
