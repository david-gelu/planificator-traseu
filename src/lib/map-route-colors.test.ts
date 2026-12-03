import { describe, expect, it } from "vitest";
import { createMapRouteColors } from "./map-route-colors";

describe("createMapRouteColors", () => {
  it("keeps unique feed colors and distinguishes duplicate colors", () => {
    const colors = createMapRouteColors([
      { id: "te1", color: "#00a3e8" },
      { id: "te2", color: "#00a3e8" },
      { id: "regular", color: "#123456" },
    ]);

    expect(colors.get("te1")).not.toBe(colors.get("te2"));
    expect(colors.get("regular")).toBe("#123456");
  });
});
