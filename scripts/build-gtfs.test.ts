import { describe, expect, it } from "vitest";
import { formatGtfsTime, haversineMeters, parseCsv, parseGtfsTime } from "./build-gtfs";

describe("conversie GTFS", () => {
  it("convertește ore peste miezul nopții", () => {
    expect(parseGtfsTime("25:15:30")).toBe(90930);
    expect(formatGtfsTime(90930)).toBe("25:15:30");
  });

  it("convertește un CSV simplu și păstrează virgulele citate", () => {
    const rows = parseCsv('stop_id,stop_name\ns1,"Centru, Piața"\n');
    expect(rows).toEqual([{ stop_id: "s1", stop_name: "Centru, Piața" }]);
  });

  it("calculează distanța Haversine într-un interval rezonabil", () => {
    const distance = haversineMeters(45.6427, 25.5887, 45.6468, 25.6121);
    expect(distance).toBeGreaterThan(1800);
    expect(distance).toBeLessThan(2200);
  });
});
