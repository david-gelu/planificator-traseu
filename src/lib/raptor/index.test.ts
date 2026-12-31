import { describe, expect, it } from "vitest";
import { planJourneys, type RoutingData } from "./index";

const stops = [
  { id: "A", name: "A", lat: 45.64, lon: 25.58 },
  { id: "B", name: "B", lat: 45.66, lon: 25.58 },
  { id: "C", name: "C", lat: 45.68, lon: 25.58 },
  { id: "D", name: "D", lat: 45.7, lon: 25.58 },
  { id: "E", name: "E", lat: 45.72, lon: 25.58 },
  { id: "F", name: "F", lat: 45.74, lon: 25.58 },
];

function fixture(
  trips: RoutingData["trips"],
  serviceDates: RoutingData["serviceDates"] = { weekday: ["20261203"] },
  pedestrianTransfers: RoutingData["pedestrianTransfers"] = [],
): RoutingData {
  return {
    stops,
    routes: [
      { id: "r1", shortName: "1", name: "Ruta 1", color: "#123456" },
      { id: "r2", shortName: "2", name: "Ruta 2", color: "#654321" },
    ],
    trips,
    shapes: {},
    pedestrianTransfers,
    serviceDates,
  };
}

function trip(
  id: string,
  routeId: string,
  stopIds: string[],
  stopTimes: number[],
  serviceId = "weekday",
) {
  return {
    id,
    routeId,
    serviceId,
    headsign: "Destinație",
    directionId: 0,
    shapeId: "",
    stopIds,
    stopTimes,
  };
}

const request = (
  from: number,
  to: number,
  timeSeconds: number,
  date = "20261203",
) => ({
  origin: { lat: stops[from].lat, lon: stops[from].lon },
  destination: { lat: stops[to].lat, lon: stops[to].lon },
  date,
  timeSeconds,
  windowMinutes: 0,
});

describe("planJourneys", () => {
  it("găsește o cursă directă", () => {
    const data = fixture([
      trip("direct", "r1", ["A", "B", "C"], [3600, 3900, 4200]),
    ]);
    const journeys = planJourneys(data, request(0, 2, 3500));
    expect(journeys[0]?.arrivalTime).toBe(4200);
    expect(journeys[0]?.transfers).toBe(0);
    expect(journeys[0]?.legs[0]).toMatchObject({
      type: "wait",
      departureTime: 3500,
      arrivalTime: 3600,
    });
  });

  it("găsește o călătorie cu un transfer", () => {
    const data = fixture([
      trip("first", "r1", ["A", "B"], [3600, 3900]),
      trip("second", "r2", ["B", "D"], [4200, 4800]),
    ]);
    const journeys = planJourneys(data, request(0, 3, 3500));
    expect(journeys[0]?.transfers).toBe(1);
    expect(journeys[0]?.legs.filter((leg) => leg.type === "ride")).toHaveLength(
      2,
    );
  });

  it("folosește transferul pietonal între stații apropiate", () => {
    const data = fixture(
      [
        trip("first", "r1", ["A", "B"], [3600, 3900]),
        trip("second", "r2", ["C", "D"], [4300, 4900]),
      ],
      { weekday: ["20261203"] },
      [{ fromStopId: "B", toStopId: "C", seconds: 100 }],
    );
    const journeys = planJourneys(data, request(0, 3, 3500));
    expect(journeys[0]?.legs.some((leg) => leg.type === "walk")).toBe(true);
    expect(journeys[0]?.arrivalTime).toBe(4900);
  });

  it("returnează listă goală când nu există rută", () => {
    const data = fixture([trip("direct", "r1", ["A", "B"], [3600, 3900])]);
    expect(planJourneys(data, request(0, 5, 3500))).toEqual([]);
  });

  it("nu propune curse care pleacă după fereastra de căutare", () => {
    const data = fixture([
      trip("late", "r1", ["A", "D"], [6 * 3600, 6 * 3600 + 600]),
    ]);

    expect(
      planJourneys(data, {
        ...request(0, 3, 0),
        windowMinutes: 60,
      }),
    ).toEqual([]);
  });

  it("include cursele din ziua anterioară care trec după miezul nopții", () => {
    const data = fixture(
      [trip("night", "r1", ["A", "D"], [24 * 3600 + 300, 24 * 3600 + 900])],
      { weekday: ["20261202"] },
    );
    const journeys = planJourneys(data, request(0, 3, 200, "20261203"));
    expect(journeys[0]?.arrivalTime).toBe(900);
  });

  it("respectă datele de serviciu pentru sărbătoare", () => {
    const data = fixture(
      [trip("holiday", "r1", ["A", "D"], [3600, 4200], "holiday")],
      { holiday: ["20261225"] },
    );
    expect(planJourneys(data, request(0, 3, 3500, "20261225"))).toHaveLength(1);
    expect(planJourneys(data, request(0, 3, 3500, "20261226"))).toEqual([]);
  });

  it("arată și alte linii directe care ajung puțin mai târziu", () => {
    const data = fixture([
      trip("rapid", "r1", ["A", "B", "C"], [3600, 3900, 4200]),
      trip("alt", "r2", ["A", "B", "C"], [3660, 4000, 4500]),
      trip("tarziu", "r2", ["A", "B", "C"], [3700, 5000, 6200]),
    ]);
    const journeys = planJourneys(data, request(0, 2, 3500));
    const lines = journeys.map((journey) =>
      journey.legs.filter((leg) => leg.type === "ride").map((leg) => leg.route?.shortName).join("+"),
    );
    // linia 1 (cea mai bună) și linia 2 cu 5 minute mai târziu; cursa care ajunge cu 33 de minute mai târziu nu apare
    expect(lines).toEqual(["1", "2"]);
    expect(journeys.every((journey) => journey.transfers === 0)).toBe(true);
  });

  it("nu propune variante cu schimb inutil când există o cursă directă la fel de rapidă", () => {
    const data = fixture([
      trip("direct", "r1", ["A", "B", "C"], [3600, 3900, 4200]),
      trip("tronson1", "r2", ["A", "B"], [3600, 3900]),
      trip("tronson2", "r1", ["B", "C"], [3950, 4200]),
    ]);
    const journeys = planJourneys(data, request(0, 2, 3500));
    expect(journeys).toHaveLength(1);
    expect(journeys[0].transfers).toBe(0);
  });

  it("nu propune schimbul de pe o linie pe aceeași linie", () => {
    const data = fixture([
      trip("t1", "r1", ["A", "B"], [3600, 3900]),
      trip("t2", "r1", ["B", "C"], [3950, 4200]),
    ]);
    expect(planJourneys(data, request(0, 2, 3500))).toEqual([]);
  });
});