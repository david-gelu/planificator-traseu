import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("stațiile din feed", () => {
  it("fiecare stație fără linii este o zonă de stație cu peroane deservite", () => {
    const manifest = JSON.parse(readFileSync("public/data/manifest.json", "utf8"));
    const routing = JSON.parse(readFileSync(`public${manifest.routing}`, "utf8")) as {
      stops: Array<{ id: string; name: string }>;
      stopLines: Record<string, string[]>;
    };
    const orphans = routing.stops.filter((stop) => !(routing.stopLines[stop.id]?.length ?? 0)).filter(
      (stop) =>
        !routing.stops.some(
          (other) =>
            other.id !== stop.id &&
            other.name === stop.name &&
            (routing.stopLines[other.id]?.length ?? 0) > 0,
        ),
    );
    // Dacă pică: o stație nu are nicio linie și nu are peroane cu același nume.
    // Pagina ei /statii/... ar fi goală; exclude-o din build sau ascunde-o.
    expect(orphans.map((stop) => `${stop.id} ${stop.name}`)).toEqual([]);
  });
});
