import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  computeLineStats,
  describeLine,
  formatClock,
  minutesText,
  pickRepresentativeDates,
  stopsText,
  tripsText,
  type StatsRouting,
  type StatsTrip,
} from "./line-stats";

function trip(overrides: Partial<StatsTrip> & { start: number }): StatsTrip {
  const { start, ...rest } = overrides;
  return {
    routeId: "r1",
    serviceId: "wk",
    directionId: 0,
    headsign: "Capăt B",
    stopIds: ["a", "b", "c"],
    stopTimes: [start, start + 300, start + 900],
    ...rest,
  };
}

const lookups = {
  stopName: (id: string) => ({ a: "Capăt A", b: "Mijloc", c: "Capăt B", d: "Alt capăt" })[id] ?? id,
  routeShortName: (id: string) => id.toUpperCase(),
};

// 2026-12-23 e miercuri, 24 joi, 26 sâmbătă, 27 duminică
const routing: StatsRouting = {
  trips: [
    trip({ start: 6 * 3600 }),
    trip({ start: 6 * 3600 + 600 }),
    trip({ start: 6 * 3600 + 1200 }),
    trip({ start: 25 * 3600 }),
    trip({ start: 8 * 3600, serviceId: "we" }),
    trip({ start: 7 * 3600, directionId: 1, stopIds: ["c", "b", "a"], headsign: "Capăt A" }),
    trip({ routeId: "r2", start: 7 * 3600, stopIds: ["b", "d"], stopTimes: [0, 100] }),
  ],
  serviceDates: {
    wk: ["20261223", "20261224", "20261225"],
    we: ["20261226", "20261227"],
  },
  stopLines: { a: ["r1"], b: ["r1", "r2"], c: ["r1"], d: ["r2"] },
};

describe("statistici pe linie", () => {
  it("alege zile reprezentative pe tip de zi", () => {
    const dates = pickRepresentativeDates(routing, new Date(2026, 11, 23));
    expect(dates).toEqual({
      weekday: "20261223",
      saturday: "20261226",
      sunday: "20261227",
    });
  });

  it("calculează prima/ultima cursă, intervalele și capetele", () => {
    const dates = pickRepresentativeDates(routing, new Date(2026, 11, 23));
    const stats = computeLineStats(routing, "r1", dates, lookups);
    const [out, back] = stats.directions;

    expect(out.from).toBe("Capăt A");
    expect(out.to).toBe("Capăt B");
    expect(out.stopCount).toBe(3);
    expect(out.durationMinutes).toBe(15);
    expect(out.days.weekday?.count).toBe(4);
    expect(out.days.weekday?.first).toBe(6 * 3600);
    expect(out.days.weekday?.last).toBe(25 * 3600);
    expect(out.days.weekday?.bands.morning.headwayMinutes).toBe(10);
    expect(out.days.saturday?.count).toBe(1);
    expect(back.days.weekday?.count).toBe(1);
    expect(stats.hubs).toEqual([{ name: "Mijloc", otherLines: 1 }]);
    expect(stats.connections[0]).toMatchObject({ routeId: "r2", sharedStops: 1 });
  });

  it("descrie linia în română, inclusiv cursele după miezul nopții", () => {
    const dates = pickRepresentativeDates(routing, new Date(2026, 11, 23));
    const text = describeLine("1", computeLineStats(routing, "r1", dates, lookups)).join(" ");

    expect(text).toContain("Linia 1 circulă între Capăt A și Capăt B");
    expect(text).toContain("după miezul nopții");
    expect(text).toContain("Stații de schimb importante: Mijloc");
  });

  it("formatează numerele în română", () => {
    expect(formatClock(25 * 3600 + 600)).toBe("01:10");
    expect(minutesText(1)).toBe("1 minut");
    expect(minutesText(5)).toBe("5 minute");
    expect(minutesText(20)).toBe("20 de minute");
    expect(tripsText(121)).toBe("121 de curse");
    expect(stopsText(9)).toBe("9 stații");
  });

  it("funcționează pe feedul real din repo", () => {
    const manifest = JSON.parse(readFileSync("public/data/manifest.json", "utf8"));
    const routingReal = JSON.parse(
      readFileSync(`public${manifest.routing}`, "utf8"),
    ) as StatsRouting & { stops: Array<{ id: string; name: string }>; routes: Array<{ id: string; shortName: string }> };
    const names = new Map(routingReal.stops.map((s) => [s.id, s.name]));
    const shorts = new Map(routingReal.routes.map((r) => [r.id, r.shortName]));
    const dates = pickRepresentativeDates(routingReal, new Date());
    expect(dates.weekday).not.toBeNull();

    for (const route of routingReal.routes.slice(0, 15)) {
      const stats = computeLineStats(routingReal, route.id, dates, {
        stopName: (id) => names.get(id) ?? id,
        routeShortName: (id) => shorts.get(id) ?? id,
      });
      expect(stats.directions.length).toBeGreaterThan(0);
      expect(describeLine(route.shortName, stats).length).toBeGreaterThan(1);
    }
  });
});
