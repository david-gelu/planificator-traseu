import { getRoutingPackage, getRoutes, getStops } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";
import { NetworkMapLoader } from "@/components/network-map-loader";
import { createMapRoutes } from "@/lib/map-data";

export const metadata = pageMetadata({
  title: "Harta rețelei RATBV",
  description: "Vizualizează liniile și stațiile RATBV pe hartă.",
  path: "/harta",
});

export default function MapPage() {
  const routes = getRoutes();
  const routing = getRoutingPackage();
  const mapRoutes = createMapRoutes(routes, routing);

  return (
    <div className="mx-auto max-w-full min-w-0 max-w-[calc(100%-2rem)] sm:px-[5rem] py-5 sm:py-8">
      <h1 className="mb-6 text-3xl font-bold">Harta rețelei</h1>
      <NetworkMapLoader routes={mapRoutes} stops={getStops()} />
    </div>
  );
}
