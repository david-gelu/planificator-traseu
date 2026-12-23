import { describe, expect, it } from "vitest";
import {
  buildSnapshot,
  diffSnapshots,
  mergeEntries,
  type Snapshot,
} from "./detect-changes";

const NOW = "2026-12-13T10:00:00.000Z";

function snapshot(overrides: {
  routes?: Array<{ id: string; shortName: string; name: string }>;
  times?: number[];
  polyline?: string;
  stopIds?: string[];
  dates?: string[];
  manifest?: Record<string, string>;
  raptor?: string;
} = {}): Snapshot {
  const manifest = overrides.manifest ?? {
    routes: "/data/routes.aaaaaaaaaaaa.json",
    routing: "/data/routing.aaaaaaaaaaaa.json",
    "feed-info": "/data/feed-info.aaaaaaaaaaaa.json",
  };
  return buildSnapshot({
    routes: overrides.routes ?? [{ id: "4", shortName: "4", name: "Centru - Bartolomeu" }],
    routing: {
      trips: [
        {
          routeId: "4",
          serviceId: "Mo-Fr",
          directionId: 0,
          shapeId: "p4",
          stopIds: overrides.stopIds ?? ["s1", "s2", "s3"],
          stopTimes: overrides.times ?? [21600, 22080, 22500],
        },
      ],
      shapes: { p4: overrides.polyline ?? "abc" },
      serviceDates: { "Mo-Fr": overrides.dates ?? ["20261214", "20261215"] },
    },
    manifestJson: JSON.stringify(manifest),
    manifest,
    raptorSource: overrides.raptor ?? "raptor-v1",
  });
}

describe("detectarea modificărilor de date", () => {
  it("nu produce alerte când nimic nu se schimbă", () => {
    expect(diffSnapshots(snapshot(), snapshot(), NOW)).toEqual([]);
  });

  it("detectează o linie nouă, eliminată sau redenumită", () => {
    const base = snapshot();
    const added = snapshot({
      routes: [
        { id: "4", shortName: "4", name: "Centru - Bartolomeu" },
        { id: "9", shortName: "9", name: "Noua" },
      ],
    });
    const renamed = snapshot({
      routes: [{ id: "4", shortName: "4", name: "Centru - Noua destinație" }],
    });

    expect(diffSnapshots(base, added, NOW).map((item) => item.type)).toEqual(["route"]);
    expect(diffSnapshots(added, base, NOW)[0].details[0]).toContain("Linie eliminată");
    expect(diffSnapshots(base, renamed, NOW)[0].details[0]).toContain("a devenit");
  });

  it("detectează schimbarea traseului (geometrie sau stații)", () => {
    const base = snapshot();
    const geometry = diffSnapshots(base, snapshot({ polyline: "xyz" }), NOW);
    const stops = diffSnapshots(base, snapshot({ stopIds: ["s1", "s3"] }), NOW);

    expect(geometry.map((item) => item.type)).toContain("traseu");
    expect(geometry.find((item) => item.type === "traseu")?.lines).toEqual(["4"]);
    expect(stops.map((item) => item.type)).toContain("traseu");
  });

  it("detectează schimbarea programului pe linie", () => {
    const changed = diffSnapshots(snapshot(), snapshot({ times: [21900, 22380, 22800] }), NOW);
    const program = changed.find((item) => item.type === "program");

    expect(program?.lines).toEqual(["4"]);
    expect(changed.some((item) => item.type === "traseu")).toBe(false);
  });

  it("semnalează calendarul doar când orele sunt aceleași", () => {
    const changed = diffSnapshots(snapshot(), snapshot({ dates: ["20261214"] }), NOW);

    expect(changed).toHaveLength(1);
    expect(changed[0].type).toBe("program");
    expect(changed[0].lines).toEqual([]);
  });

  it("detectează schimbarea fișierului raptor.js", () => {
    const changed = diffSnapshots(snapshot(), snapshot({ raptor: "raptor-v2" }), NOW);

    expect(changed.map((item) => item.type)).toEqual(["raptor"]);
  });

  it("detectează schimbarea manifest.json și listează cheile reîncărcate", () => {
    const manifest = {
      routes: "/data/routes.aaaaaaaaaaaa.json",
      routing: "/data/routing.bbbbbbbbbbbb.json",
      "feed-info": "/data/feed-info.aaaaaaaaaaaa.json",
    };
    const changed = diffSnapshots(snapshot(), snapshot({ manifest }), NOW);

    expect(changed.map((item) => item.type)).toEqual(["manifest"]);
    expect(changed[0].details[0]).toContain("routing");
  });

  it("ignoră manifestul când s-a schimbat doar feed-info", () => {
    const manifest = {
      routes: "/data/routes.aaaaaaaaaaaa.json",
      routing: "/data/routing.aaaaaaaaaaaa.json",
      "feed-info": "/data/feed-info.cccccccccccc.json",
    };

    expect(diffSnapshots(snapshot(), snapshot({ manifest }), NOW)).toEqual([]);
  });

  it("nu depinde de ordinea curselor și nu dublează intrările", () => {
    const first = diffSnapshots(snapshot(), snapshot({ times: [1, 2, 3] }), NOW);
    const merged = mergeEntries(first, first);

    expect(merged).toHaveLength(first.length);
  });

  it("păstrează cel mult limita de intrări, cele noi primele", () => {
    const old = Array.from({ length: 5 }, (_, index) => ({
      id: `old-${index}`,
      type: "route" as const,
      detectedAt: NOW,
      title: "x",
      details: [],
      lines: [],
    }));
    const fresh = { ...old[0], id: "fresh" };

    expect(mergeEntries(old, [fresh], 3).map((item) => item.id)).toEqual([
      "fresh",
      "old-0",
      "old-1",
    ]);
  });
});
