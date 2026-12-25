import { describe, expect, it } from "vitest";
import { adsAllowedOnPath } from "./ad-policy";

describe("politica de reclame", () => {
  it("blochează instrumentele, stațiile și paginile juridice", () => {
    for (const path of ["/harta", "/planificator", "/favorite", "/statii", "/statii/sanitas", "/cookies", "/confidentialitate", "/licente"]) {
      expect(adsAllowedOnPath(path)).toBe(false);
    }
  });
  it("permite paginile cu conținut", () => {
    for (const path of ["/", "/linii/20", "/orare/20", "/ghiduri", "/ghiduri/poiana-brasov-cu-autobuzul", "/alerte", "/despre"]) {
      expect(adsAllowedOnPath(path)).toBe(true);
    }
    expect(adsAllowedOnPath("/statiile-mele")).toBe(true);
  });
});
