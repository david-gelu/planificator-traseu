import { describe, expect, it } from "vitest";
import { getApprovedHouseAds, type HouseAd } from "./ads";

describe("getApprovedHouseAds", () => {
  it("only returns active, reviewed ads approved for a general audience", () => {
    const ads: HouseAd[] = [
      {
        id: "approved",
        sponsor: "Local sponsor",
        title: "Community event",
        description: "A family event",
        href: "/",
        audience: "general",
        active: true,
        reviewed: true,
      },
      {
        id: "unreviewed",
        sponsor: "Unknown sponsor",
        title: "Unreviewed",
        description: "Needs review",
        href: "/",
        audience: "general",
        active: true,
        reviewed: false,
      },
      {
        id: "restricted",
        sponsor: "Restricted sponsor",
        title: "Not family suitable",
        description: "Restricted category",
        href: "/",
        audience: "restricted",
        active: true,
        reviewed: true,
      },
      {
        id: "inactive",
        sponsor: "Inactive sponsor",
        title: "Inactive promotion",
        description: "No longer active",
        href: "/",
        audience: "general",
        active: false,
        reviewed: true,
      },
    ];

    expect(getApprovedHouseAds(ads)).toEqual([ads[0]]);
  });
});
