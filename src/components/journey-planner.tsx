"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { AddressGeocoder } from "@/components/address-geocoder";
import { Calendar } from "@/components/calendar";
import { Combobox } from "@/components/ui/combobox";
import { NetworkMapLoader } from "@/components/network-map-loader";
import { createMapRoutes } from "@/lib/map-data";
import { buildJourneyOverlay } from "@/lib/journey-map";
import { createPlannerStopOptions } from "@/lib/planner-stops";
import { explainNoResults } from "@/lib/planner-diagnostics";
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

function formatTime(seconds: number) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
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
  const [selectedJourneyIndex, setSelectedJourneyIndex] = useState(0);
  const [hasSearched, setHasSearched] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState<{
    origin: GtfsStop;
    destination: GtfsStop;
    date: string;
    timeSeconds: number;
    mode: "depart-at" | "arrive-by";
  } | null>(null);
  const [mapResetKey, setMapResetKey] = useState(0);
  const mapSectionRef = useRef<HTMLElement | null>(null);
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

  const allStops = useMemo(() => routing?.stops ?? [], [routing]);
  const stops = useMemo(
    () => createPlannerStopOptions(routing?.stops ?? [], routing?.stopLines ?? {}),
    [routing],
  );
  const stopOptions = useMemo(
    () => stops.map(({ stop, label }) => ({ value: stop.id, label })),
    [stops],
  );
  const routes: GtfsRoute[] = routing?.routes ?? [];
  const mapRoutes = useMemo(
    () => (routing ? createMapRoutes(routing.routes, routing) : []),
    [routing],
  );
  const selectedJourney = journeys[selectedJourneyIndex];
  const selectedMapRouteIds = useMemo(
    () =>
      Array.from(
        new Set(
          selectedJourney?.legs
            .filter((leg) => leg.type === "ride")
            .map((leg) => leg.route?.id)
            .filter((routeId): routeId is string => Boolean(routeId)) ?? [],
        ),
      ),
    [selectedJourney],
  );
  const selectedMapDirectionId = useMemo(() => {
    if (selectedMapRouteIds.length !== 1 || !selectedJourney) return undefined;

    const routeId = selectedMapRouteIds[0];
    const routeLeg = selectedJourney.legs.find(
      (leg) =>
        leg.type === "ride" &&
        leg.route?.id === routeId &&
        Boolean(leg.geometry),
    );
    const geometry = routeLeg?.type === "ride" ? routeLeg.geometry : undefined;
    if (!geometry) return undefined;

    const route = mapRoutes.find((candidate) => candidate.id === routeId);
    const direction = route?.directions.find((candidate) =>
      candidate.patterns.some((pattern) =>
        pattern.geometries.includes(geometry),
      ),
    );
    return direction ? String(direction.id) : undefined;
  }, [mapRoutes, selectedJourney, selectedMapRouteIds]);

  const stopsById = useMemo(
    () => new Map(allStops.map((stop) => [stop.id, stop])),
    [allStops],
  );
  const previewOrigin =
    searched?.origin ?? stops.find((option) => option.stop.id === originId)?.stop ?? null;
  const previewDestination =
    searched?.destination ??
    stops.find((option) => option.stop.id === destinationId)?.stop ??
    null;
  const overlay = useMemo(
    () =>
      buildJourneyOverlay(
        selectedJourney?.legs,
        stopsById,
        previewOrigin,
        previewDestination,
      ),
    [selectedJourney, stopsById, previewOrigin, previewDestination],
  );
  const noResultReasons = useMemo(
    () =>
      routing && searched && hasSearched && !busy && !error && journeys.length === 0
        ? explainNoResults({ routing, ...searched })
        : [],
    [routing, searched, hasSearched, busy, error, journeys.length],
  );

  function resetResults() {
    setJourneys([]);
    setSelectedJourneyIndex(0);
    setHasSearched(false);
    setSearched(null);
    setError("");
  }

  function showOnMap(index: number) {
    setSelectedJourneyIndex(index);
    // Se schimbă cheia chiar dacă varianta e aceeași, ca harta să revină la varianta
    // afișată în listă după ce ai ales altă linie direct pe hartă.
    setMapResetKey((value) => value + 1);
    requestAnimationFrame(() => {
      const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      mapSectionRef.current?.scrollIntoView({
        behavior: reduce ? "auto" : "smooth",
        block: "start",
      });
    });
  }

  async function search() {
    if (!routing) {
      setError("Datele de transport încă se încarcă.");
      return;
    }
    const origin = stops.find((option) => option.stop.id === originId)?.stop;
    const destination = stops.find(
      (option) => option.stop.id === destinationId,
    )?.stop;
    if (!origin || !destination) {
      setError("Alege o stație de plecare și una de destinație.");
      return;
    }

    const date = [
      departureDateTime.getFullYear(),
      String(departureDateTime.getMonth() + 1).padStart(2, "0"),
      String(departureDateTime.getDate()).padStart(2, "0"),
    ].join("");
    const timeSeconds =
      departureDateTime.getHours() * 3600 + departureDateTime.getMinutes() * 60;
    setError("");
    setJourneys([]);
    setSelectedJourneyIndex(0);
    setSearched({ origin, destination, date, timeSeconds, mode });
    setHasSearched(true);
    setBusy(true);
    try {
      if (!workerRef.current) {
        workerRef.current = new Worker("/workers/raptor.js", {
          type: "module",
        }) as RoutingWorker;
        workerRef.current.postMessage({ type: "initialize", data: routing });
      }
      const worker = workerRef.current;
      const id = ++requestId.current;
      const request: JourneyRequest = {
        origin: { lat: origin.lat, lon: origin.lon },
        destination: { lat: destination.lat, lon: destination.lon },
        date,
        timeSeconds,
        mode,
        windowMinutes: 60,
        maxTransfers: 4,
        maxResults: 8,
      };

      await new Promise<void>((resolve, reject) => {
        worker.onmessage = (event) => {
          if (event.data.id !== id) return;
          const results = event.data.journeys ?? [];
          setJourneys(results);
          setSelectedJourneyIndex(0);
          if (event.data.error) reject(new Error(event.data.error));
          else resolve();
        };
        worker.onerror = () =>
          reject(new Error("Worker-ul de planificare a eșuat."));
        worker.postMessage({ type: "search", id, request });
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
        const closest = stops
          .map(({ stop }) => ({
            stop,
            distance: Math.hypot(
              (stop.lat - position.coords.latitude) * 111000,
              (stop.lon - position.coords.longitude) * 75000,
            ),
          }))
          .sort((a, b) => a.distance - b.distance)[0];
        if (closest) {
          setOriginId(closest.stop.id);
          resetResults();
        }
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
    if (!routing) {
      setError("Datele de transport încă se încarcă.");
      return;
    }
    const closest = stops
      .map(({ stop }) => ({
        stop,
        distance: Math.hypot(
          (stop.lat - point.lat) * 111000,
          (stop.lon - point.lon) * 75000,
        ),
      }))
      .sort((a, b) => a.distance - b.distance)[0];
    if (!closest) {
      setError("Nu am găsit o stație apropiată în rețeaua de transport.");
      return;
    }

    resetResults();
    if (target === "origin") setOriginId(closest.stop.id);
    else setDestinationId(closest.stop.id);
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
            <Combobox
              id="journey-origin"
              aria-label="Stația de plecare"
              options={stopOptions}
              value={originId}
              onValueChange={(value) => {
                setOriginId(value);
                resetResults();
              }}
              placeholder="Alege stația de plecare"
              searchPlaceholder="Caută stația de plecare..."
            />
          </div>
          <div className="grid gap-2 text-sm font-medium">
            <Label htmlFor="journey-destination">Destinație</Label>
            <Combobox
              id="journey-destination"
              aria-label="Stația de destinație"
              options={stopOptions}
              value={destinationId}
              onValueChange={(value) => {
                setDestinationId(value);
                resetResults();
              }}
              placeholder="Alege destinația"
              searchPlaceholder="Caută stația de destinație..."
            />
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
            <Combobox
              id="journey-mode"
              aria-label="Mod de călătorie"
              options={[
                { value: "depart-at", label: "Plec la" },
                { value: "arrive-by", label: "Ajung până la" },
              ]}
              value={mode}
              onValueChange={(value) => {
                if (value === "depart-at" || value === "arrive-by")
                  setMode(value);
              }}
              placeholder="Alege modul de călătorie"
              searchPlaceholder="Caută modul de călătorie..."
            />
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
              disabled={!routing}
              onChoose={(point) => chooseAddress(point, "origin")}
            />
            <AddressGeocoder
              label="destinație"
              disabled={!routing}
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
      {searched && hasSearched && !busy && (
        <section
          className="mt-6 rounded-lg border bg-card p-4"
          aria-labelledby="search-summary-heading"
        >
          <h2 id="search-summary-heading" className="mb-1 text-lg font-semibold">
            Căutarea ta
          </h2>
          <p className="text-sm">
            <span className="font-medium">{searched.origin.name}</span> →{" "}
            <span className="font-medium">{searched.destination.name}</span>
            <span className="text-muted-foreground">
              {" · "}
              {searched.mode === "depart-at" ? "plecare" : "sosire"} {formatTime(searched.timeSeconds)}
              {" · "}
              {searched.date.slice(6, 8)}.{searched.date.slice(4, 6)}.{searched.date.slice(0, 4)}
            </span>
          </p>
          {journeys.length === 0 && noResultReasons.length > 0 && (
            <div role="status" className="mt-3 space-y-1 text-sm">
              <p className="font-medium">Nu am găsit variante pentru această căutare.</p>
              {noResultReasons.map((reason) => (
                <p key={reason} className="text-muted-foreground">
                  {reason}
                </p>
              ))}
              <p className="text-muted-foreground">
                Harta de mai jos arată plecarea (A) și destinația (B).
              </p>
            </div>
          )}
        </section>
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
                  <Button
                    type="button"
                    variant={
                      selectedJourneyIndex === index ? "default" : "outline"
                    }
                    aria-pressed={selectedJourneyIndex === index}
                    onClick={() => showOnMap(index)}
                    className="w-fit"
                  >
                    {selectedJourneyIndex === index
                      ? "Afișată pe hartă · arată din nou"
                      : `Arată varianta ${index + 1} pe hartă`}
                  </Button>
                </CardHeader>
                <CardContent>
                  <ol className="grid gap-3">
                    {journey.legs.map((leg, legIndex) => {
                      const fromName =
                        leg.fromStopId === "__origin__"
                          ? "Origine"
                          : (allStops.find((stop) => stop.id === leg.fromStopId)
                              ?.name ?? leg.fromStopId);
                      const toName =
                        leg.toStopId === "__destination__"
                          ? "Destinație"
                          : (allStops.find((stop) => stop.id === leg.toStopId)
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
                </CardContent>
              </Card>
            ))}
          </div>
        </section>
      )}
      {routing && (
        <section
          ref={mapSectionRef}
          className="mt-8 scroll-mt-4"
          aria-labelledby="planner-map-heading"
        >
          <h2 id="planner-map-heading" className="mb-4 text-2xl font-bold">
            {selectedJourney
              ? `Harta variantei ${selectedJourneyIndex + 1}`
              : searched
                ? "Harta căutării"
                : "Harta rețelei"}
          </h2>
          <NetworkMapLoader
            key={[
              mapResetKey,
              searched ? `${searched.origin.id}>${searched.destination.id}` : "-",
              selectedJourneyIndex,
              selectedJourney?.departureTime,
              selectedJourney?.arrivalTime,
              selectedMapRouteIds.join(","),
              selectedMapDirectionId,
            ].join(":")}
            routes={mapRoutes}
            stops={allStops}
            initialSelectedRouteIds={
              selectedJourney ? selectedMapRouteIds : undefined
            }
            initialSelectedDirectionId={selectedMapDirectionId}
            showLegend={false}
            highlights={overlay.highlights}
            walkLines={overlay.walkLines}
            fitOnlyHighlights={overlay.highlights.length > 0}
          />
        </section>
      )}
      {routing && journeys.length === 0 && !busy && !error && !hasSearched && (
        <p role="status" className="mt-6 text-muted-foreground">
          Alege plecarea și destinația, apoi apasă „Caută variante”. Stațiile alese apar pe hartă.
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
