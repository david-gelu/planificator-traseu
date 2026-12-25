import { notFound } from "next/navigation";
import { getRoutingPackage, getRoutes, getStops, routeSlug } from "@/lib/data";
import { breadcrumbJsonLd, JsonLd, pageMetadata } from "@/lib/seo";
import { FavoriteToggle } from "@/components/favorite-toggle";
import { alerts } from "@/lib/alerts";
import { safeHttpUrl } from "@/lib/url";
import { stopSlug } from "@/lib/slugs";
import { NetworkMapLoader } from "@/components/network-map-loader";
import { createMapRoutes } from "@/lib/map-data";
import { LineDirectionTabs } from "@/components/line-direction-tabs";
import { LineSummary } from "@/components/line-summary";
import { getLineSummary } from "@/lib/line-summary";
import { getPublishedLineNote } from "@/lib/line-notes";
import { formatClock, stopsText } from "@/lib/line-stats";
import Link from "next/link";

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
    const direction = getLineSummary(route.id)?.stats.directions[0];
    const firstWeekday = direction?.days.weekday?.first;
    const facts = direction
      ? `${direction.from} – ${direction.to}, ${stopsText(direction.stopCount)}${
          firstWeekday === undefined
            ? ""
            : `, prima plecare ${formatClock(firstWeekday)} în zilele lucrătoare`
        }. `
      : "";
    return pageMetadata({
      title: `Linia ${route.shortName} Brașov: traseu, stații și orar RATBV`,
      description: `Linia ${route.shortName} Brașov: ${facts}Traseu pe hartă, stații pe sensuri și legături cu alte linii (date neoficiale).`,
      path: `/linii/${slug}`,
    });
  });
}

export default async function LineDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const routes = getRoutes();
  const route = routes.find((item) => routeSlug(item) === slug);
  if (!route) notFound();
  const routing = getRoutingPackage();
  const stops = getStops();
  const mapRoutes = createMapRoutes(routes, routing);
  const stopById = new Map(stops.map((stop) => [stop.id, stop]));
  const patterns = routing.patterns.filter(
    (pattern) => pattern.routeId === route.id,
  );
  const routeAlerts = alerts.filter(
    (alert) =>
      !alert.draft &&
      (alert.lines.length === 0 ||
        alert.lines.some((line) => line === route.id || line === route.shortName)),
  );
  const summary = getLineSummary(route.id);
  const note = getPublishedLineNote(route.id);
  const connections = (summary?.stats.connections ?? []).flatMap((connection) => {
    const linked = routes.find((item) => item.id === connection.routeId);
    return linked
      ? [
          {
            shortName: linked.shortName,
            href: `/linii/${routeSlug(linked)}`,
            sharedStops: connection.sharedStops,
          },
        ]
      : [];
  });
  const directions = Array.from(
    new Set(patterns.map((pattern) => pattern.directionId)),
  )
    .sort((a, b) => a - b)
    .map((directionId) => ({
      id: directionId,
      patterns: patterns
        .filter((pattern) => pattern.directionId === directionId)
        .map((pattern, patternIndex) => ({
          id: `${directionId}-${patternIndex}`,
          stops: pattern.stopIds.flatMap((stopId, index) => {
            const stop = stopById.get(stopId);
            if (!stop) return [];

            const linkedRoutes = (
              routing.stopLines[stopId]?.filter(
                (routeId) => routeId !== route.id,
              ) ?? []
            ).flatMap((routeId) => {
              const linkedRoute = routes.find((item) => item.id === routeId);
              return linkedRoute
                ? [
                    {
                      id: linkedRoute.id,
                      shortName: linkedRoute.shortName,
                      href: `/linii/${routeSlug(linkedRoute)}`,
                    },
                  ]
                : [];
            });

            return [
              {
                id: `${stopId}-${index}`,
                number: index + 1,
                name: stop.name,
                href: `/statii/${stopSlug(stop, stops)}`,
                linkedRoutes,
              },
            ];
          }),
        })),
    }));

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <JsonLd
        value={breadcrumbJsonLd([
          { name: "Acasă", path: "/" },
          { name: "Linii", path: "/linii" },
          { name: `Linia ${route.shortName}`, path: `/linii/${slug}` },
        ])}
      />
      <h1 className="mb-2 text-3xl font-bold">Linia {route.shortName}</h1>
      <p className="mb-8 text-muted-foreground">{route.name}</p>
      <div className="mb-6">
        <FavoriteToggle kind="routes" id={route.id} />
      </div>
      {routeAlerts.map((alert) => (
        <aside
          key={alert.id}
          className="mb-6 rounded-lg border border-amber-400 bg-amber-50 p-4 dark:border-amber-700 dark:bg-amber-950/40"
        >
          <h2 className="font-semibold">{alert.title}</h2>
          <p className="text-sm">Perioadă: {alert.period}</p>
          {alert.body && <p className="mt-2 whitespace-pre-line">{alert.body}</p>}
          {safeHttpUrl(alert.sourceUrl) && (
            <a
              className="text-sm underline"
              href={safeHttpUrl(alert.sourceUrl) ?? undefined}
              rel="noreferrer"
            >
              Sursa anunțului
            </a>
          )}
        </aside>
      ))}
      {note && (
        <section className="mb-8" aria-labelledby="line-note-heading">
          <h2 id="line-note-heading" className="mb-2 text-2xl font-bold">
            Pe scurt, despre linia {route.shortName}
          </h2>
          {note.split(/\n{2,}/).map((paragraph) => (
            <p key={paragraph} className="mb-2">
              {paragraph}
            </p>
          ))}
        </section>
      )}
      {summary && (
        <LineSummary
          shortName={route.shortName}
          sentences={summary.sentences}
          stats={summary.stats}
          connections={connections}
        />
      )}
      <p className="mb-6 text-sm">
        <Link className="underline" href={`/orare/${slug}`}>
          Orarul complet al liniei {route.shortName}
        </Link>
        {" · "}
        <Link className="underline" href="/ghiduri">
          Ghiduri pentru pasageri
        </Link>
      </p>
      <LineDirectionTabs key={route.id} directions={directions} />
      <section className="mt-10" aria-labelledby="route-map-heading">
        <h2 id="route-map-heading" className="mb-4 text-2xl font-bold">
          Traseul pe hartă
        </h2>
        <NetworkMapLoader
          key={route.id}
          routes={mapRoutes}
          stops={stops}
          initialSelectedRouteId={route.id}
          showLegend={false}
        />
      </section>
    </article>
  );
}
