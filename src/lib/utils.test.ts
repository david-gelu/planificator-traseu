import { describe, expect, it } from "vitest";
import { normalizeCalendarValue } from "./utils";

describe("normalizeCalendarValue", () => {
  it("keeps a valid date and rejects invalid values", () => {
    const date = new Date("2026-12-03T10:00:00");

    expect(normalizeCalendarValue(date)).toBe(date);
    expect(normalizeCalendarValue(new Date(Number.NaN))).toBeNull();
    expect(normalizeCalendarValue("2026-12-03")).toBeNull();
  });

  it("preserves arrays and partial date ranges", () => {
    const date = new Date("2026-12-03T10:00:00");

    expect(normalizeCalendarValue([date])).toEqual([date]);
    expect(normalizeCalendarValue([date, null])).toEqual([date, null]);
    expect(normalizeCalendarValue([null, null])).toBeNull();
  });
});
