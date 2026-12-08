import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getRoutes, routeSlug } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Linii RATBV în Brașov",
  description: "Lista liniilor RATBV, traseele și stațiile lor.",
  path: "/linii",
});

export default function LinesPage() {
  const routes = getRoutes();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Linii RATBV</h1>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {routes.map((route) => (
          <Card key={route.id}>
            <CardHeader>
              <CardTitle className="flex items-center gap-3">
                <span
                  className="grid size-12 place-items-center rounded-full border-4 bg-card font-semibold text-card-foreground"
                  style={{ borderColor: route.color }}
                >
                  {route.shortName}
                </span>
                Linia {route.shortName}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-3 text-sm text-muted-foreground">{route.name}</p>
              <Link
                className="font-medium underline"
                href={`/linii/${routeSlug(route)}`}
              >
                Vezi traseul
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
