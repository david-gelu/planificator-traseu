import Link from "next/link";
import { getRoutes, routeSlug } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Orare RATBV",
  description: "Alege o linie RATBV și consultă orele de plecare.",
  path: "/orare",
});

export default function TimetablesPage() {
  const routes = getRoutes();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Orare RATBV</h1>
      <div className="grid gap-3 sm:grid-cols-2">
        {routes.map((route) => (
          <Link
            key={route.id}
            href={`/orare/${routeSlug(route)}`}
            className="rounded-lg border p-4 font-semibold hover:border-sky-500"
          >
            Linia {route.shortName} — {route.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
