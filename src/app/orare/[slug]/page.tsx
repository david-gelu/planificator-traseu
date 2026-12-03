import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { getRoutingPackage, getRoutes, routeSlug } from "@/lib/data";
import { breadcrumbJsonLd, JsonLd, pageMetadata } from "@/lib/seo";

const TimetableTable = dynamic(
  () =>
    import("@/components/timetable-table").then(
      (module) => module.TimetableTable,
    ),
  {
    loading: () => (
      <div className="h-64 animate-pulse rounded-lg border bg-muted" />
    ),
  },
);

export function generateStaticParams() {
  return getRoutes().map((route) => ({ slug: routeSlug(route) }));
}

export function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return params.then(({ slug }) => {
    const route = getRoutes().find((item) => routeSlug(item) === slug);
    if (!route) return {};
    return pageMetadata({
      title: `Orar linia ${route.shortName} Brașov`,
      description: `Orele de plecare ale liniei RATBV ${route.shortName}, pe sensuri și tipuri de zi.`,
      path: `/orare/${slug}`,
    });
  });
}

export default async function TimetableDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const route = getRoutes().find((item) => routeSlug(item) === slug);
  if (!route) notFound();
  const routing = getRoutingPackage();
  const trips = routing.trips
    .filter((trip) => trip.routeId === route.id && trip.stopTimes.length > 0)
    .map((trip) => ({
      directionId: trip.directionId,
      serviceId: trip.serviceId,
      departureTime: trip.stopTimes[0],
    }));
  const serviceIds = new Set(trips.map((trip) => trip.serviceId));
  const timetable = {
    trips,
    serviceDates: Object.fromEntries(
      Array.from(serviceIds, (serviceId) => [
        serviceId,
        routing.serviceDates[serviceId] ?? [],
      ]),
    ),
  };

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <JsonLd
        value={breadcrumbJsonLd([
          { name: "Acasă", path: "/" },
          { name: "Orare", path: "/orare" },
          { name: `Linia ${route.shortName}`, path: `/orare/${slug}` },
        ])}
      />
      <h1 className="mb-2 text-3xl font-bold">Orar linia {route.shortName}</h1>
      <p className="mb-6 text-muted-foreground">{route.name}</p>
      <TimetableTable timetable={timetable} />
    </article>
  );
}
