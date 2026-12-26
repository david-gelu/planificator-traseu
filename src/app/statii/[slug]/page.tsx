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
import { stopSchedule } from "@/lib/guide-facts";
import { DAY_TYPE_LABELS, formatClock, ro, tripsText, type DayType } from "@/lib/line-stats";
import { getRepresentativeDates } from "@/lib/line-summary";
import { getPublishedStopNote } from "@/lib/stop-notes";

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
      description: `Liniile RATBV care opresc la stația ${stop.name}, programul pe linii (zile lucrătoare, sâmbătă, duminică) și stațiile din apropiere. Date neoficiale.`,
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
  // Feedul conține „zone de stație” (relation/…) fără curse proprii: ele grupează
  // peroanele cu același nume. Pagina lor adună liniile și programul tuturor peroanelor.
  const platforms = routing.stops.filter(
    (candidate) =>
      candidate.id !== stop.id &&
      candidate.name === stop.name &&
      (routing.stopLines[candidate.id]?.length ?? 0) > 0,
  );
  const isStation =
    (routing.stopLines[stop.id]?.length ?? 0) === 0 && platforms.length > 0;
  const routeIds = isStation
    ? Array.from(new Set(platforms.flatMap((platform) => routing.stopLines[platform.id] ?? [])))
    : (routing.stopLines[stop.id] ?? []);
  const metersFromHere = (candidate: { lat: number; lon: number }) => {
    const toRadians = (value: number) => (value * Math.PI) / 180;
    const dLat = toRadians(candidate.lat - stop.lat);
    const dLon = toRadians(candidate.lon - stop.lon);
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(toRadians(stop.lat)) *
      Math.cos(toRadians(candidate.lat)) *
      Math.sin(dLon / 2) ** 2;
    return 12742000 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  };
  // Peroanele cu același nume nu sunt „în apropiere”: sunt aceeași stație și au secțiune proprie.
  const nearby = routing.stops
    .filter((candidate) => candidate.id !== stop.id && candidate.name !== stop.name)
    .map((candidate) => ({ stop: candidate, distance: metersFromHere(candidate) }))
    .filter((item) => item.distance <= 200)
    .sort((a, b) => a.distance - b.distance);
  const stationEntry = isStation
    ? null
    : routing.stops.find(
      (candidate) =>
        candidate.id !== stop.id &&
        candidate.name === stop.name &&
        (routing.stopLines[candidate.id]?.length ?? 0) === 0,
    );

  const dates = getRepresentativeDates();
  const dayTypes = Object.keys(DAY_TYPE_LABELS) as DayType[];
  const thisStop = new Set(isStation ? platforms.map((platform) => platform.id) : [stop.id]);
  const perDay = Object.fromEntries(
    dayTypes.map((type) => [type, stopSchedule(routing, routes, thisStop, dates[type])]),
  ) as Record<DayType, ReturnType<typeof stopSchedule>>;
  const schedule = Array.from(
    new Set(dayTypes.flatMap((type) => perDay[type].map((row) => row.shortName))),
  )
    .sort((a, b) => a.localeCompare(b, "ro", { numeric: true }))
    .map((shortName) => ({
      shortName,
      days: Object.fromEntries(
        dayTypes.map((type) => [
          type,
          perDay[type].find((row) => row.shortName === shortName) ?? null,
        ]),
      ) as Record<DayType, (typeof perDay)[DayType][number] | null>,
    }));
  const weekdayRows = perDay.weekday;
  const first = weekdayRows.length ? Math.min(...weekdayRows.map((row) => row.first)) : null;
  const last = weekdayRows.length ? Math.max(...weekdayRows.map((row) => row.last)) : null;
  const note = getPublishedStopNote(stop.name);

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
      <p className="mb-6 text-muted-foreground">
        {isStation
          ? `Stație-nod RATBV în Brașov, cu ${ro(platforms.length, "peron sau stație", "peroane sau stații", "peroane sau stații")}`
          : "Stație RATBV în Brașov"}
      </p>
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
      {note && (
        <section className="mb-8" aria-labelledby="stop-note-heading">
          <h2 id="stop-note-heading" className="mb-2 text-xl font-semibold">
            Despre stația {stop.name}
          </h2>
          {note.split(/\n{2,}/).map((paragraph) => (
            <p key={paragraph} className="mb-2">
              {paragraph}
            </p>
          ))}
        </section>
      )}
      <section className="mb-8" aria-labelledby="stop-schedule-heading">
        <h2 id="stop-schedule-heading" className="mb-2 text-xl font-semibold">
          Program pe linii în această stație
        </h2>
        <p className="mb-3 text-sm text-muted-foreground">
          {first === null || last === null
            ? "Nu există plecări în feed pentru această stație."
            : `${routeIds.length === 1 ? `La ${stop.name} oprește o singură linie` : `La ${stop.name} opresc ${ro(routeIds.length, "linie", "linii", "linii")}`}${isStation ? " (pe toate peroanele)" : ""}. În zilele lucrătoare, primul autobuz trece pe aici la ${formatClock(first)}, iar ultimul la ${formatClock(last)}${last >= 24 * 3600 ? " (după miezul nopții)" : ""}, conform feedului.`}
        </p>
        {schedule.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[30rem] border-collapse text-sm">
              <thead>
                <tr className="border-b text-left">
                  <th className="py-2 pr-3 font-semibold">Linia</th>
                  {dayTypes.map((type) => (
                    <th key={type} className="py-2 pr-3 font-semibold">
                      {DAY_TYPE_LABELS[type]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {schedule.map((row) => (
                  <tr key={row.shortName} className="border-b">
                    <th scope="row" className="py-2 pr-3 text-left font-medium">
                      {row.shortName}
                    </th>
                    {dayTypes.map((type) => {
                      const cell = row.days[type];
                      return (
                        <td key={type} className="py-2 pr-3">
                          {cell
                            ? `${formatClock(cell.first)}–${formatClock(cell.last)} (${tripsText(cell.count)})`
                            : "–"}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          Plecări din această stație, în zile reprezentative. Date neoficiale; verifică pe ratbv.ro.
        </p>
      </section>
      {platforms.length > 0 && (
        <section className="mb-8" aria-labelledby="platforms-heading">
          <h2 id="platforms-heading" className="mb-2 text-xl font-semibold">
            {isStation ? "Peroane și stații cu acest nume" : `Alte peroane ale stației ${stop.name}`}
          </h2>
          {!isStation && (
            <p className="mb-3 text-sm text-muted-foreground">
              Stația {stop.name} are mai multe puncte de oprire, pentru direcții sau linii diferite. Verifică
              pe care dintre ele oprește linia ta.
              {stationEntry && (
                <>
                  {" "}
                  <Link className="underline" href={`/statii/${stopSlug(stationEntry, routing.stops)}`}>
                    Vezi toate liniile stației
                  </Link>
                  .
                </>
              )}
            </p>
          )}
          <ul className="space-y-2">
            {platforms.map((platform) => {
              const lineNames = (routing.stopLines[platform.id] ?? [])
                .map((id) => routes.find((route) => route.id === id)?.shortName ?? id)
                .sort((a, b) => a.localeCompare(b, "ro", { numeric: true }));
              return (
                <li key={platform.id}>
                  <Link className="underline" href={`/statii/${stopSlug(platform, routing.stops)}`}>
                    {platform.name}
                  </Link>
                  <span className="ml-2 text-sm text-muted-foreground">
                    linii: {lineNames.join(", ")}
                    {!isStation ? ` · la ${Math.round(metersFromHere(platform))} m` : ""}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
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