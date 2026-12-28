import Link from "next/link";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

type LinkedRoute = {
  id: string;
  shortName: string;
  href: string;
};

type DirectionPattern = {
  id: string;
  stops: Array<{
    id: string;
    number: number;
    name: string;
    href: string;
    linkedRoutes: LinkedRoute[];
  }>;
};

export type LineDirection = {
  id: number;
  patterns: DirectionPattern[];
};

export function LineDirectionTabs({
  directions,
}: {
  directions: LineDirection[];
}) {
  const firstDirection = directions[0];
  if (!firstDirection) return null;

  return (
    <Tabs
      key={firstDirection.id}
      defaultValue={String(firstDirection.id)}
      className="mb-8 grid"
      orientation="vertical"
    >
      <TabsList aria-label="Sensul traseului" className="w-full">
        {directions.map((direction) => (
          <TabsTrigger key={direction.id} value={String(direction.id)}>
            Sens {direction.id === 0 ? "dus" : "întors"}
          </TabsTrigger>
        ))}
      </TabsList>
      {directions.map((direction) => (
        <TabsContent key={direction.id} value={String(direction.id)}>
          {direction.patterns.map((pattern) => (
            <ol key={pattern.id} className="mb-4 grid gap-2 md:grid-cols-2">
              {pattern.stops.map((stop) => (
                <li key={stop.id} className="rounded-lg border p-3">
                  <span className="mr-2 inline-grid size-6 place-items-center rounded-full bg-secondary text-xs font-bold text-secondary-foreground">
                    {stop.number}
                  </span>
                  <Link className="font-medium underline" href={stop.href}>
                    {stop.name}
                  </Link>
                  {stop.linkedRoutes.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {stop.linkedRoutes.map((route) => (
                        <Link
                          key={route.id}
                          href={route.href}
                          className="rounded-full bg-muted px-2 py-1 text-xs font-semibold text-foreground"
                        >
                          Linia {route.shortName}
                        </Link>
                      ))}
                    </div>
                  )}
                </li>
              ))}
            </ol>
          ))}
        </TabsContent>
      ))}
    </Tabs>
  );
}
