import dynamic from "next/dynamic";
import { getRoutingPackage, getRoutes, getStops } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

const NetworkMap = dynamic(
  () => import("@/components/network-map").then((module) => module.NetworkMap),
  { loading: () => <div className="h-[400px] animate-pulse rounded-lg border bg-slate-100" /> },
);

export const metadata = pageMetadata({
  title: "Harta rețelei RATBV",
  description: "Vizualizează liniile și stațiile RATBV pe hartă.",
  path: "/harta",
});

export default function MapPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Harta rețelei</h1>
      <NetworkMap
        routes={getRoutes()}
        stops={getStops()}
        routing={getRoutingPackage()}
      />
    </div>
  );
}
