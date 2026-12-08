import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getRoutingPackage,
  getRoutes,
  getStops,
  routeSlug,
  stopSlug,
} from "@/lib/data";
import { breadcrumbJsonLd, JsonLd, pageMetadata } from "@/lib/seo";
import { FavoriteToggle } from "@/components/favorite-toggle";

export function generateStaticParams() {
  const stops = getStops();
  return stops.map((stop) => ({ slug: stopSlug(stop, stops) }));
}

export function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return params.then(({ slug }) => {
    const stops = getStops();
    const stop = stops.find((item) => stopSlug(item, stops) === slug);
    if (!stop) return {};
    return pageMetadata({
      title: `Stația ${stop.name} Brașov: linii și orar RATBV`,
      description: `Liniile RATBV care opresc la stația ${stop.name}, prima și ultima cursă orientativă.`,
      path: `/statii/${slug}`,
    });
  });
}

export default async function StopDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const stops = getStops();
  const stop = stops.find((item) => stopSlug(item, stops) === slug);
  if (!stop) notFound();
  const routes = getRoutes();
  const routing = getRoutingPackage();
  const routeIds = routing.stopLines[stop.id] ?? [];
  const nearby = routing.stops
    .filter((candidate) => candidate.id !== stop.id)
    .map((candidate) => {
      const toRadians = (value: number) => (value * Math.PI) / 180;
      const dLat = toRadians(candidate.lat - stop.lat);
      const dLon = toRadians(candidate.lon - stop.lon);
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRadians(stop.lat)) *
          Math.cos(toRadians(candidate.lat)) *
          Math.sin(dLon / 2) ** 2;
      const distance = 12742000 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      return { stop: candidate, distance };
    })
    .filter((item) => item.distance <= 200)
    .sort((a, b) => a.distance - b.distance);

  const relatedTrips = routing.trips.filter((trip) =>
    trip.stopIds.includes(stop.id),
  );
  const times = relatedTrips.flatMap((trip) =>
    trip.stopIds
      .map((stopId, index) => ({ stopId, time: trip.stopTimes[index] }))
      .filter((item) => item.stopId === stop.id)
      .map((item) => item.time),
  );
  const first = times.length ? Math.min(...times) : null;
  const last = times.length ? Math.max(...times) : null;

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  };

  return (
    <article className="mx-auto max-w-4xl px-4 py-8">
      <JsonLd
        value={{
          "@context": "https://schema.org",
          "@type": "BusStop",
          name: stop.name,
          geo: {
            "@type": "GeoCoordinates",
            latitude: stop.lat,
            longitude: stop.lon,
          },
          ...(process.env.NEXT_PUBLIC_SITE_URL
            ? {
                url: `${process.env.NEXT_PUBLIC_SITE_URL.replace(/\/+$/, "")}/statii/${slug}`,
              }
            : {}),
        }}
      />
      <JsonLd
        value={breadcrumbJsonLd([
          { name: "Acasă", path: "/" },
          { name: "Stații", path: "/statii" },
          { name: stop.name, path: `/statii/${slug}` },
        ])}
      />
      <h1 className="mb-2 text-3xl font-bold">{stop.name}</h1>
      <p className="mb-6 text-muted-foreground">Stație RATBV în Brașov</p>
      <div className="mb-6">
        <FavoriteToggle kind="stops" id={stop.id} />
      </div>
      <section className="mb-8 rounded-lg border p-4">
        <h2 className="mb-3 text-xl font-semibold">Linii care opresc aici</h2>
        <div className="flex flex-wrap gap-2">
          {routeIds.map((routeId) => {
            const route = routes.find((item) => item.id === routeId);
            return route ? (
              <Link
                key={routeId}
                href={`/linii/${routeSlug(route)}`}
                className="rounded-full border-2 bg-card px-3 py-2 text-sm font-bold text-card-foreground"
                style={{ borderColor: route.color }}
              >
                Linia {route.shortName}
              </Link>
            ) : null;
          })}
        </div>
      </section>
      <section className="mb-8 grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold">Prima plecare orientativă</h2>
          <p className="mt-2 text-2xl">
            {first === null ? "Indisponibilă" : formatTime(first)}
          </p>
        </div>
        <div className="rounded-lg border p-4">
          <h2 className="font-semibold">Ultima plecare orientativă</h2>
          <p className="mt-2 text-2xl">
            {last === null ? "Indisponibilă" : formatTime(last)}
          </p>
        </div>
      </section>
      {nearby.length > 0 && (
        <section>
          <h2 className="mb-3 text-xl font-semibold">Stații în apropiere</h2>
          <ul className="space-y-2">
            {nearby.map(({ stop: candidate, distance }) => (
              <li key={candidate.id}>
                <Link
                  className="underline"
                  href={`/statii/${stopSlug(candidate, routing.stops)}`}
                >
                  {candidate.name}
                </Link>
                <span className="ml-2 text-sm text-muted-foreground">
                  {Math.round(distance)} m
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
