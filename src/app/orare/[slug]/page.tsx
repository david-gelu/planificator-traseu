import type { Metadata } from "next";
import dynamic from "next/dynamic";
import { notFound } from "next/navigation";
import { getRoutingPackage, getRoutes, routeSlug } from "@/lib/data";

const TimetableTable = dynamic(
  () => import("@/components/timetable-table").then((module) => module.TimetableTable),
  { loading: () => <div className="h-64 animate-pulse rounded-lg border bg-slate-100" /> },
);

export function generateStaticParams() {
  return getRoutes().map((route) => ({ slug: routeSlug(route) }));
}

export function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  return params.then(({ slug }) => {
    const route = getRoutes().find((item) => routeSlug(item) === slug);
    if (!route) return {};
    return {
      title: `Orar linia ${route.shortName} Brașov`,
      description: `Orele de plecare ale liniei RATBV ${route.shortName}, pe sensuri și tipuri de zi.`,
    };
  });
}

export default async function TimetableDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const route = getRoutes().find((item) => routeSlug(item) === slug);
  if (!route) notFound();

  return (
    <article className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold">Orar linia {route.shortName}</h1>
      <p className="mb-6 text-muted-foreground">{route.name}</p>
      <TimetableTable route={route} routing={getRoutingPackage()} />
    </article>
  );
}
