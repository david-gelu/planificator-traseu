import { describe, expect, it } from "vitest";
import { buildJourneyOverlay } from "./journey-map";
import { explainNoResults, type DiagRouting } from "./planner-diagnostics";

const a = { id: "a", name: "Gară", lat: 45.65, lon: 25.6 };
const b = { id: "b", name: "Centru", lat: 45.64, lon: 25.59 };
const c = { id: "c", name: "Noua", lat: 45.62, lon: 25.65 };
const stopsById = new Map([a, b, c].map((s) => [s.id, s]));

describe("marcaje pentru călătorie", () => {
  it("adaugă plecare, destinație, urcări/coborâri și porțiuni pe jos", () => {
    const overlay = buildJourneyOverlay(
      [
        { type: "walk", fromStopId: "__origin__", toStopId: "a" },
        { type: "ride", fromStopId: "a", toStopId: "b", route: { shortName: "4" } },
        { type: "wait", fromStopId: "b", toStopId: "b" },
        { type: "ride", fromStopId: "b", toStopId: "c", route: { shortName: "17" } },
        { type: "walk", fromStopId: "c", toStopId: "__destination__" },
      ],
      stopsById,
      { id: "o", name: "Plecare X", lat: 45.651, lon: 25.601 },
      { id: "d", name: "Destinație Y", lat: 45.621, lon: 25.651 },
    );
    expect(overlay.highlights.map((h) => h.kind)).toEqual(["origin", "destination", "board", "alight", "board", "alight"]);
    expect(overlay.highlights[2].label).toBe("Urci în Gară (linia 4)");
    expect(overlay.walkLines).toHaveLength(2);
    expect(overlay.walkLines[0][0]).toEqual([45.651, 25.601]);
  });

  it("arată plecarea și destinația și fără rezultate", () => {
    const overlay = buildJourneyOverlay(undefined, stopsById, a, c);
    expect(overlay.highlights.map((h) => h.id)).toEqual(["origin:a", "destination:c"]);
    expect(overlay.walkLines).toEqual([]);
  });
});

const routing: DiagRouting = {
  stops: [a, b, c],
  trips: [{ serviceId: "wk", stopIds: ["a", "b"], stopTimes: [8 * 3600, 8 * 3600 + 600] }],
  serviceDates: { wk: ["20261221"] },
};
const base = { routing, origin: a, destination: b, mode: "depart-at" as const };

describe("explicații pentru „nicio variantă”", () => {
  it("spune când nu există curse în ziua aleasă", () => {
    const text = explainNoResults({ ...base, destination: c, date: "20261225", timeSeconds: 9 * 3600 });
    expect(text[0]).toContain("Nu există curse în feed pentru 25.12.2026");
    expect(text[0]).toContain("21.12.2026");
  });

  it("spune când destinația nu are stații cu curse în apropiere", () => {
    const text = explainNoResults({ ...base, destination: c, date: "20261221", timeSeconds: 7 * 3600 });
    expect(text.join(" ")).toContain("nu oprește niciun autobuz în stațiile aflate la sub 800 m de destinație");
  });

  it("spune când ora aleasă e după ultima plecare", () => {
    const text = explainNoResults({ ...base, date: "20261221", timeSeconds: 20 * 3600 });
    expect(text[0]).toContain("După 20:00 nu mai pleacă autobuze");
    expect(text[0]).toContain("ultima plecare: 08:00");
  });

  it("recunoaște aceeași stație și cazul general", () => {
    expect(explainNoResults({ ...base, destination: a, date: "20261221", timeSeconds: 0 })[0]).toContain("aceeași stație");
    expect(explainNoResults({ ...base, date: "20261221", timeSeconds: 7 * 3600 })[0]).toContain("nu am găsit o legătură");
  });
});
