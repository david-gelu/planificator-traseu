import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { pageMetadata } from "@/lib/seo";
import { getRoutes, routeSlug } from "@/lib/data";
import { alerts } from "@/lib/alerts";

export const metadata = pageMetadata({
  title: "Acasă",
  description: "Caută trasee RATBV în Brașov și planifică o călătorie.",
  path: "/",
});

export default function Home() {
  const popularRoutes = getRoutes().slice(0, 4);
  const activeAlerts = alerts.filter((alert) => !alert.draft);

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 md:px-8">
      <section className="mb-8">
        <p className="mb-2 text-sm font-semibold text-muted-foreground">
          Transport public
        </p>
        <h1 className="max-w-2xl text-3xl font-bold tracking-tight md:text-5xl">
          Planifică-ți călătoria prin Brașov
        </h1>
      </section>

      <Card className="mb-8">
        <CardHeader>
          <CardTitle>Căutare rapidă</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
            <Input aria-label="Punct de plecare" placeholder="De la..." />
            <Input aria-label="Destinație" placeholder="Până la..." />
            <Button asChild>
              <Link href="/planificator">Caută traseu</Link>
            </Button>
          </form>
        </CardContent>
      </Card>

      <section className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">Linii populare</h2>
        <div className="flex flex-wrap gap-2">
          {popularRoutes.map((route) => (
            <Link
              key={route.id}
              href={`/linii/${routeSlug(route)}`}
              className="rounded-full border-2 bg-card px-4 py-2 font-semibold text-card-foreground"
              style={{ borderColor: route.color }}
            >
              Linia {route.shortName}
            </Link>
          ))}
        </div>
      </section>

      <section className="mb-8">
        <h2 className="mb-3 text-xl font-semibold">Alerte active</h2>
        {activeAlerts.length ? (
          <ul className="grid gap-2">
            {activeAlerts.map((alert) => (
              <li
                key={alert.id}
                className="rounded-lg border border-amber-300 bg-amber-50 p-3 dark:border-amber-700 dark:bg-amber-950/40"
              >
                <Link href="/alerte" className="font-semibold underline">
                  {alert.title}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            Nu sunt alerte active publicate.
          </p>
        )}
      </section>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Linii</CardTitle>
          </CardHeader>
          <CardContent>
            <Link className="underline underline-offset-4" href="/linii">
              Vezi liniile RATBV
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Stații</CardTitle>
          </CardHeader>
          <CardContent>
            <Link className="underline underline-offset-4" href="/statii">
              Caută o stație
            </Link>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Alerte</CardTitle>
          </CardHeader>
          <CardContent>
            <Link className="underline underline-offset-4" href="/alerte">
              Consultă modificările
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
