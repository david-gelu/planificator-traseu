export type HouseAd = {
  id: string;
  sponsor: string;
  title: string;
  description: string;
  href: string;
  audience: "general" | "restricted";
  active: boolean;
  reviewed: boolean;
};

const houseAds: HouseAd[] = [
  {
    id: "brasov-trip-planner",
    sponsor: "Planificator Brașov",
    title: "Planifică-ți călătoria prin Brașov",
    description: "Consultă liniile, stațiile și orarele RATBV.",
    href: "/planificator",
    audience: "general",
    active: true,
    reviewed: true,
  },
];

export function getApprovedHouseAds(ads: HouseAd[]) {
  return ads.filter(
    (ad) => ad.active && ad.reviewed && ad.audience === "general",
  );
}

export const approvedHouseAds = getApprovedHouseAds(houseAds);
