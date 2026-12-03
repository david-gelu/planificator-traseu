import { describe, expect, it } from "vitest";
import { stopSlug } from "./slugs";

describe("slug-uri pentru stații", () => {
  it("păstrează numele simplu pentru prima stație și separă numele duplicate", () => {
    const stops = [
      { id: "stop-1", name: "Centru" },
      { id: "stop-2", name: "Centru" },
      { id: "stop-3", name: "Livada Poștei" },
      { id: "stop-4", name: "Livada Poștei" },
    ];

    const slugs = stops.map((stop) => stopSlug(stop, stops));
    expect(slugs[0]).toBe("centru");
    expect(new Set(slugs).size).toBe(stops.length);
  });
});
