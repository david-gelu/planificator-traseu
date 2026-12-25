import { describe, expect, it } from "vitest";
import {
  classifyDate,
  directConnections,
  linesAtStopNames,
  stopIdsByName,
  stopSchedule,
  topInterchanges,
} from "./guide-facts";
import type { StatsRouting } from "./line-stats";

const stops = [
  { id: "g", name: "Terminal Gară" },
  { id: "p", name: "Primărie" },
  { id: "c", name: "Livada Poștei" },
];
const routes = [
  { id: "r1", shortName: "1" },
  { id: "r2", shortName: "2" },
];
const t = (routeId: string, stopIds: string[], stopTimes: number[], serviceId = "wk") => ({
  routeId, serviceId, directionId: 0, headsign: "", stopIds, stopTimes,
});
const routing: StatsRouting = {
  trips: [
    t("r1", ["g", "p", "c"], [28800, 29400, 30000]),
    t("r1", ["g", "p", "c"], [32400, 33000, 33600]),
    t("r1", ["c", "p", "g"], [28800, 29400, 30000]), // sens invers: nu intră
    t("r2", ["g", "c"], [36000, 36900], "we"),
  ],
  serviceDates: { wk: ["20261221", "20261222"], we: ["20261226"] },
  stopLines: { g: ["r1", "r2"], p: ["r1"], c: ["r1", "r2"] },
};

describe("fapte pentru ghiduri", () => {
  it("găsește conexiuni directe în ordinea traseului, cu durată și program", () => {
    const result = directConnections(routing, routes, stopIdsByName(stops, ["Terminal Gară"]), stopIdsByName(stops, ["Livada Poștei"]), "20261221");
    expect(result).toEqual([
      { routeId: "r1", shortName: "1", minutes: 20, first: 28800, last: 32400, trips: 2 },
    ]);
    // în zi de weekend apare doar linia 2
    const weekend = directConnections(routing, routes, stopIdsByName(stops, ["Terminal Gară"]), stopIdsByName(stops, ["Livada Poștei"]), "20261226");
    expect(weekend.map((item) => item.shortName)).toEqual(["2"]);
  });

  it("listează liniile la stații și nodurile de transfer", () => {
    expect(linesAtStopNames(routing, routes, stops, ["Terminal Gară"])).toEqual(["1", "2"]);
    expect(topInterchanges(routing, routes, stops, 1)[0].lines).toEqual(["1", "2"]);
  });

  it("clasifică o zi după programul de referință", () => {
    const reference = { weekday: "20261221", saturday: "20261226", sunday: null };
    expect(classifyDate(routing, "20261222", reference).kind).toBe("zi lucrătoare");
    expect(classifyDate(routing, "20261226", reference).kind).toBe("sâmbătă");
    expect(classifyDate(routing, "20270101", reference).kind).toBe("fără curse");
  });

  it("calculează plecările dintr-o stație și ignoră sosirile în capăt", () => {
    const schedule = stopSchedule(routing, routes, stopIdsByName(stops, ["Primărie"]), "20261221");
    expect(schedule).toEqual([{ routeId: "r1", shortName: "1", first: 29400, last: 33000, count: 3 }]);
    // „Livada Poștei” e capăt de linie pe ruta 1 (dus): se numără doar plecările din sensul invers
    const end = stopSchedule(routing, routes, stopIdsByName(stops, ["Livada Poștei"]), "20261221");
    expect(end).toEqual([{ routeId: "r1", shortName: "1", first: 28800, last: 28800, count: 1 }]);
  });
});
