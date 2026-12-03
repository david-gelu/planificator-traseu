"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { AddressGeocoder } from "@/components/address-geocoder";
import { Calendar } from "@/components/calendar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { GtfsRoute, GtfsStop, RoutingPackage } from "@/lib/data";
import type { Journey, JourneyRequest } from "@/lib/raptor";

interface RoutingWorker extends Worker {
  onmessage:
    | ((
        event: MessageEvent<{
          id: number;
          journeys?: Journey[];
          error?: string;
        }>,
      ) => void)
    | null;
}

function decodePolyline(encoded: string) {
  let index = 0;
  let lat = 0;
  let lon = 0;
  const points: Array<[number, number]> = [];
  while (index < encoded.length) {
    let result = 0;
    let shift = 0;
    let byte = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    result = 0;
    shift = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;
    points.push([lat / 1e5, lon / 1e5]);
  }
  return points;
}

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
}

function JourneyMap({
  journey,
  routing,
}: {
  journey: Journey;
  routing: RoutingPackage;
}) {
  const points = journey.legs.flatMap((leg) => {
    const encoded = leg.geometry;
    return encoded ? decodePolyline(encoded) : [];
  });
  const latitudes = points.map(([lat]) => lat);
  const longitudes = points.map(([, lon]) => lon);
  const minLat = Math.min(...latitudes);
  const maxLat = Math.max(...latitudes);
  const minLon = Math.min(...longitudes);
  const maxLon = Math.max(...longitudes);
  const project = ([lat, lon]: [number, number]) => {
    const x =
      maxLon === minLon ? 300 : ((lon - minLon) / (maxLon - minLon)) * 520 + 40;
    const y =
      maxLat === minLat ? 200 : ((maxLat - lat) / (maxLat - minLat)) * 330 + 35;
    return [x, y] as [number, number];
  };
  const stopById = new Map(routing.stops.map((stop) => [stop.id, stop]));

  if (!points.length) return null;

  return (
    <svg
      viewBox="0 0 600 400"
      role="img"
      aria-label="Hartă schematică a călătoriei selectate"
      className="mt-4 h-auto w-full rounded-lg border bg-muted"
    >
      {journey.legs
        .filter((leg) => leg.type === "ride" && leg.geometry)
        .map((leg, index) => {
          const routePoints = decodePolyline(leg.geometry!).map(project);
          return (
            <polyline
              key={`${leg.fromStopId}-${leg.toStopId}-${index}`}
              points={routePoints.map((point) => point.join(",")).join(" ")}
              fill="none"
              stroke={leg.route?.color ?? "#075985"}
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          );
        })}
      {journey.legs
        .filter((leg) => leg.type === "ride")
        .flatMap((leg) => [leg.fromStopId, leg.toStopId])
        .filter((stopId, index, list) => list.indexOf(stopId) === index)
        .map((stopId) => {
          const stop = stopById.get(stopId);
          if (!stop) return null;
          const [x, y] = project([stop.lat, stop.lon]);
          return (
            <g key={stopId}>
              <circle
                cx={x}
                cy={y}
                r="5"
                fill="white"
                stroke="#0f172a"
                strokeWidth="2"
              />
              <title>{stop.name}</title>
            </g>
          );
        })}
    </svg>
  );
}

export function JourneyPlanner() {
  const [routing, setRouting] = useState<RoutingPackage | null>(null);
  const [originId, setOriginId] = useState("");
  const [destinationId, setDestinationId] = useState("");
  const [departureDateTime, setDepartureDateTime] = useState(() => {
    const now = new Date();
    now.setMinutes(Math.ceil(now.getMinutes() / 5) * 5, 0, 0);
    return now;
  });
  const [mode, setMode] = useState<"depart-at" | "arrive-by">("depart-at");
  const [journeys, setJourneys] = useState<Journey[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const workerRef = useRef<RoutingWorker | null>(null);
  const requestId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    fetch("/data/manifest.json")
      .then((response) => {
        if (!response.ok)
          throw new Error(
            `Nu s-a putut încărca indexul de date (${response.status}).`,
          );
        return response.json() as Promise<Record<string, string>>;
      })
      .then(async (manifest) => {
        const path = manifest.routing;
        if (!path) throw new Error("Pachetul de rutare nu este publicat.");
        const response = await fetch(path);
        if (!response.ok)
          throw new Error(
            `Nu s-a putut încărca pachetul de rutare (${response.status}).`,
          );
        const data = (await response.json()) as RoutingPackage;
        if (!cancelled) {
          setRouting(data);
          setOriginId(data.stops[0]?.id ?? "");
          setDestinationId(data.stops[1]?.id ?? "");
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled)
          setError(
            cause instanceof Error
              ? cause.message
              : "Nu s-au putut încărca datele.",
          );
      });
    return () => {
      cancelled = true;
      workerRef.current?.terminate();
      workerRef.current = null;
    };
  }, []);

  const stops: GtfsStop[] = routing?.stops ?? [];
  const routes: GtfsRoute[] = routing?.routes ?? [];

  async function search() {
    if (!routing) {
      setError("Datele de transport încă se încarcă.");
      return;
    }
    const origin = stops.find((stop) => stop.id === originId);
    const destination = stops.find((stop) => stop.id === destinationId);
    if (!origin || !destination) {
      setError("Alege o stație de plecare și una de destinație.");
      return;
    }

    setError("");
    setBusy(true);
    try {
      if (!workerRef.current) {
        workerRef.current = new Worker("/workers/raptor.js", {
          type: "module",
        }) as RoutingWorker;
      }
      const worker = workerRef.current;
      const id = ++requestId.current;
      const request: JourneyRequest = {
        origin: { lat: origin.lat, lon: origin.lon },
        destination: { lat: destination.lat, lon: destination.lon },
        date: [
          departureDateTime.getFullYear(),
          String(departureDateTime.getMonth() + 1).padStart(2, "0"),
          String(departureDateTime.getDate()).padStart(2, "0"),
        ].join(""),
        timeSeconds:
          departureDateTime.getHours() * 3600 +
          departureDateTime.getMinutes() * 60,
        mode,
        windowMinutes: 60,
        maxTransfers: 4,
        maxResults: 8,
      };

      await new Promise<void>((resolve, reject) => {
        worker.onmessage = (event) => {
          if (event.data.id !== id) return;
          setJourneys(event.data.journeys ?? []);
          if (event.data.error) reject(new Error(event.data.error));
          else resolve();
        };
        worker.onerror = () =>
          reject(new Error("Worker-ul de planificare a eșuat."));
        worker.postMessage({ id, data: routing, request });
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Planificarea călătoriei a eșuat.",
      );
    } finally {
      setBusy(false);
    }
  }

  function useGps() {
    if (!navigator.geolocation) {
      setError("Acest browser nu oferă acces la localizare.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (!routing) return;
        const closest = routing.stops
          .map((stop) => ({
            stop,
            distance: Math.hypot(
              (stop.lat - position.coords.latitude) * 111000,
              (stop.lon - position.coords.longitude) * 75000,
            ),
          }))
          .sort((a, b) => a.distance - b.distance)[0];
        if (closest) setOriginId(closest.stop.id);
      },
      () =>
        setError(
          "Nu s-a putut obține locația. Verifică permisiunile browserului.",
        ),
      { enableHighAccuracy: false, timeout: 10000 },
    );
  }

  function chooseAddress(
    point: { lat: number; lon: number },
    target: "origin" | "destination",
  ) {
    if (!routing) return;
    const closest = routing.stops
      .map((stop) => ({
        stop,
        distance: Math.hypot(
          (stop.lat - point.lat) * 111000,
          (stop.lon - point.lon) * 75000,
        ),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (closest) {
      if (target === "origin") setOriginId(closest.stop.id);
      else setDestinationId(closest.stop.id);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-2 text-3xl font-bold">Planificator de călătorii</h1>
      <p className="mb-6 text-muted-foreground">
        Alege stațiile, data și ora pentru a găsi variante de călătorie.
      </p>
      <Card>
        <CardHeader>
          <CardTitle>Detaliile călătoriei</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="grid gap-2 text-sm font-medium">
            <Label htmlFor="journey-origin">Plecare</Label>
            <Select value={originId} onValueChange={setOriginId}>
              <SelectTrigger id="journey-origin" aria-label="Stația de plecare">
                <SelectValue placeholder="Alege stația de plecare" />
              </SelectTrigger>
              <SelectContent>
                {stops.map((stop) => (
                  <SelectItem key={stop.id} value={stop.id}>
                    {stop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 text-sm font-medium">
            <Label htmlFor="journey-destination">Destinație</Label>
            <Select value={destinationId} onValueChange={setDestinationId}>
              <SelectTrigger
                id="journey-destination"
                aria-label="Stația de destinație"
              >
                <SelectValue placeholder="Alege destinația" />
              </SelectTrigger>
              <SelectContent>
                {stops.map((stop) => (
                  <SelectItem key={stop.id} value={stop.id}>
                    {stop.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2 text-sm font-medium">
            <Label htmlFor="journey-date-time">Dată și oră</Label>
            <Calendar
              id="journey-date-time"
              ariaLabel="Selectează data și ora plecării"
              value={departureDateTime}
              onChange={(value) => {
                if (value instanceof Date) setDepartureDateTime(value);
              }}
              showTime
              desc="Alege momentul plecării pentru planificarea traseului."
            />
          </div>
          <div className="grid gap-2 text-sm font-medium md:col-span-2">
            <Label htmlFor="journey-mode">Mod de călătorie</Label>
            <Select
              value={mode}
              onValueChange={(value) => {
                if (value === "depart-at" || value === "arrive-by")
                  setMode(value);
              }}
            >
              <SelectTrigger id="journey-mode" aria-label="Mod de călătorie">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="depart-at">Plec la</SelectItem>
                <SelectItem value="arrive-by">Ajung până la</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap gap-2 md:col-span-2">
            <Button type="button" onClick={search} disabled={busy || !routing}>
              {busy ? "Se caută..." : "Caută variante"}
            </Button>
            <Button type="button" variant="outline" onClick={useGps}>
              Folosește locația mea
            </Button>
          </div>
          <div className="grid gap-4 md:col-span-2 md:grid-cols-2">
            <AddressGeocoder
              label="plecare"
              onChoose={(point) => chooseAddress(point, "origin")}
            />
            <AddressGeocoder
              label="destinație"
              onChoose={(point) => chooseAddress(point, "destination")}
            />
          </div>
        </CardContent>
      </Card>

      {error && (
        <p
          role="alert"
          className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive"
        >
          {error}
        </p>
      )}
      {journeys.length > 0 && (
        <section className="mt-8" aria-labelledby="results-heading">
          <h2 id="results-heading" className="mb-4 text-2xl font-bold">
            Variante disponibile
          </h2>
          <div className="grid gap-4">
            {journeys.map((journey, index) => (
              <Card
                key={`${journey.departureTime}-${journey.arrivalTime}-${index}`}
              >
                <CardHeader>
                  <CardTitle className="flex flex-wrap items-baseline gap-3">
                    <span>
                      {formatTime(journey.departureTime)} –{" "}
                      {formatTime(journey.arrivalTime)}
                    </span>
                    <span className="text-sm font-normal text-muted-foreground">
                      {journey.transfers === 0
                        ? "Direct"
                        : `${journey.transfers} schimb`}
                    </span>
                    {typeof journey.earlyOrLateMinutes === "number" && (
                      <span className="text-sm font-normal text-muted-foreground">
                        {journey.earlyOrLateMinutes <= 0
                          ? `cu ${Math.abs(journey.earlyOrLateMinutes)} min mai devreme`
                          : `cu ${journey.earlyOrLateMinutes} min mai târziu`}
                      </span>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <ol className="grid gap-3">
                    {journey.legs.map((leg, legIndex) => {
                      const fromName =
                        leg.fromStopId === "__origin__"
                          ? "Origine"
                          : (stops.find((stop) => stop.id === leg.fromStopId)
                              ?.name ?? leg.fromStopId);
                      const toName =
                        leg.toStopId === "__destination__"
                          ? "Destinație"
                          : (stops.find((stop) => stop.id === leg.toStopId)
                              ?.name ?? leg.toStopId);
                      return (
                        <li
                          key={`${leg.type}-${legIndex}`}
                          className="flex gap-3 border-l-2 border-primary/30 pl-3"
                        >
                          <span className="min-w-24 text-sm font-semibold">
                            {formatTime(leg.departureTime)} –{" "}
                            {formatTime(leg.arrivalTime)}
                          </span>
                          <span className="text-sm">
                            {leg.type === "ride"
                              ? `Linia ${leg.route?.shortName ?? ""}: ${fromName} → ${toName} (${leg.stopCount ?? 0} stații)`
                              : leg.type === "wait"
                                ? `Așteptare la ${fromName}`
                                : `Mers pe jos: ${fromName} → ${toName}`}
                          </span>
                        </li>
                      );
                    })}
                  </ol>
                  <JourneyMap journey={journey} routing={routing!} />
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
      {routing && journeys.length === 0 && !busy && !error && (
        <p className="mt-6 text-muted-foreground">
          Completează căutarea pentru a vedea variante.
        </p>
      )}
      {routing && routes.length === 0 && (
        <p className="mt-6 text-muted-foreground">
          Nu există linii în feedul GTFS încărcat.
        </p>
      )}
    </div>
  );
}
