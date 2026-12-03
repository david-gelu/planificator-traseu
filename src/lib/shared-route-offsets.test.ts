import { describe, expect, it } from "vitest";
import { calculateSharedRouteOffsets } from "./shared-route-offsets";

describe("calculateSharedRouteOffsets", () => {
  it("separates parallel routes that share the same street", () => {
    const points: Array<[number, number]> = [
      [45.7, 25.6],
      [45.7001, 25.6001],
      [45.7002, 25.6002],
    ];
    const offsets = calculateSharedRouteOffsets(
      [
        { key: "a", routeId: "a", points },
        { key: "b", routeId: "b", points },
        { key: "c", routeId: "c", points: [...points].reverse() },
      ],
      ["a", "b", "c"],
    );

    const laneOffsets = ["a", "b", "c"].map((key) => offsets.get(key)?.[1]);
    expect(new Set(laneOffsets).size).toBe(3);
    expect(laneOffsets).toEqual([-8, 0, 8]);
  });

  it("does not separate routes that only cross at an intersection", () => {
    const offsets = calculateSharedRouteOffsets(
      [
        {
          key: "horizontal",
          routeId: "horizontal",
          points: [
            [45.7, 25.5999],
            [45.7, 25.6001],
          ],
        },
        {
          key: "vertical",
          routeId: "vertical",
          points: [
            [45.6999, 25.6],
            [45.7001, 25.6],
          ],
        },
      ],
      ["horizontal", "vertical"],
    );

    expect(offsets.get("horizontal")).toEqual([0, 0]);
    expect(offsets.get("vertical")).toEqual([0, 0]);
  });
});
