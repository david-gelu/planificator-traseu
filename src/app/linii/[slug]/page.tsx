import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getRoutingPackage, getRoutes, getStops, routeSlug } from "@/lib/data";

export function generateStaticParams() {
  return getRoutes().map((route) => ({ slug: routeSlug(route) }));
}

export function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return params.then(({ slug }) => {
    const route = getRoutes().find((item) => routeSlug(item) === slug);
    if (!route) return {};
    return {
      title: `Linia ${route.shortName} Brașov: traseu, stații și orar RATBV`,
      description: `Traseul liniei ${route.shortName}, stațiile pe sensuri și legăturile cu alte linii RATBV.`,
    };
  });
}

export default async function LineDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const routes = getRoutes();
  const route = routes.find((item) => routeSlug(item) === slug);
  if (!route) notFound();
  const routing = getRoutingPackage();
  const stops = getStops();
  const stopById = new Map(stops.map((stop) => [stop.id, stop]));
  const patterns = routing.patterns.filter((pattern) => pattern.routeId === route.id);

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold">Linia {route.shortName}</h1>
      <p className="mb-8 text-muted-foreground">{route.name}</p>
      {patterns.map((pattern) => (
        <section key={`${pattern.directionId}-${pattern.stopIds.join("-")}`} className="mb-8">
          <h2 className="mb-4 text-xl font-semibold">
            Sens {pattern.directionId === 0 ? "dus" : "întors"}
          </h2>
          <ol className="grid gap-2 md:grid-cols-2">
            {pattern.stopIds.map((stopId, index) => {
              const stop = stopById.get(stopId);
              if (!stop) return null;
              const linkedLines = routing.stopLines[stopId]?.filter((routeId) => routeId !== route.id) ?? [];
              return (
                <li key={stopId} className="rounded-lg border p-3">
                  <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-sky-100 text-xs font-bold">
                    {index + 1}
                  </span>
                  <Link className="font-medium underline" href={`/statii/${stop.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`}>
                    {stop.name}
                  </Link>
                  {linkedLines.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {linkedLines.map((linkedRouteId) => {
                        const linked = routes.find((item) => item.id === linkedRouteId);
                        return linked ? (
                          <Link
                            key={linkedRouteId}
                            href={`/linii/${routeSlug(linked)}`}
                            className="rounded-full bg-slate-100 px-2 py-1 text-xs font-semibold"
                          >
                            Linia {linked.shortName}
                          </Link>
                        ) : null;
                      })}
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </article>
  );
}
