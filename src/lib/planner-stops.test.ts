import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { GtfsStop } from "./data";
import { createPlannerStopOptions } from "./planner-stops";
import { explainNoResults, type DiagRouting } from "./planner-diagnostics";

const manifest = JSON.parse(readFileSync("public/data/manifest.json", "utf8"));
const routing = JSON.parse(readFileSync(`public${manifest.routing}`, "utf8")) as DiagRouting & {
  stops: GtfsStop[];
  stopLines: Record<string, string[]>;
};

describe("stațiile alese în planificator (feed real)", () => {
  const options = createPlannerStopOptions(routing.stops, routing.stopLines);

  it("exclud zonele de stație fără curse și aleg peronul cu cele mai multe linii", () => {
    expect(options.length).toBeGreaterThan(100);
    for (const { stop } of options) {
      expect(stop.id.startsWith("relation/")).toBe(false);
      expect(routing.stopLines[stop.id]?.length ?? 0).toBeGreaterThan(0);
    }
    const noua = options.filter(({ stop }) => stop.name === "Noua");
    expect(noua.length).toBeGreaterThan(0);
    const best = Math.max(
      ...routing.stops.filter((s) => s.name === "Noua").map((s) => routing.stopLines[s.id]?.length ?? 0),
    );
    expect(Math.max(...noua.map(({ stop }) => routing.stopLines[stop.id]?.length ?? 0))).toBe(best);
  });

  it("explică de ce nu există variante noaptea sau într-o zi fără program", () => {
    const find = (name: string) => options.find(({ stop }) => stop.name === name)!.stop;
    const date = Object.values(routing.serviceDates).flat().sort()[10];
    const night = explainNoResults({ routing, origin: find("Terminal Gară"), destination: find("Poiana Brașov"), date, timeSeconds: 2 * 3600 + 30 * 60, mode: "depart-at" });
    expect(night.length).toBeGreaterThan(0);
    const far = explainNoResults({ routing, origin: find("Terminal Gară"), destination: find("Poiana Brașov"), date: "20300101", timeSeconds: 9 * 3600, mode: "depart-at" });
    expect(far[0]).toContain("Nu există curse în feed pentru 01.01.2030");
  });
});
