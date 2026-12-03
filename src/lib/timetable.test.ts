import { describe, expect, it } from "vitest";
import { getDeparturesForDate } from "./timetable";

describe("orarul unei linii", () => {
  const timetable = {
    trips: [
      { directionId: 0, serviceId: "Mo-Fr", departureTime: 6 * 3600 },
      { directionId: 0, serviceId: "Sa", departureTime: 7 * 3600 },
      { directionId: 1, serviceId: "Mo-Fr", departureTime: 8 * 3600 },
    ],
    serviceDates: {
      "Mo-Fr": ["20261203"],
      Sa: ["20261205"],
    },
  };

  it("include numai cursele active în data și sensul selectate", () => {
    expect(getDeparturesForDate(timetable, 0, "2026-12-03")).toEqual([6 * 3600]);
    expect(getDeparturesForDate(timetable, 0, "2026-12-05")).toEqual([7 * 3600]);
  });

  it("returnează fără curse pentru date invalide sau fără serviciu", () => {
    expect(getDeparturesForDate(timetable, 0, "")).toEqual([]);
    expect(getDeparturesForDate(timetable, 0, "2026-12-06")).toEqual([]);
  });
});
