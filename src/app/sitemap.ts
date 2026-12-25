import type { MetadataRoute } from "next";
import { getGuides } from "@/lib/guides";
import { getFeedInfo, getRoutes, getStops, routeSlug, stopSlug } from "@/lib/data";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (!siteUrl) {
    console.warn("NEXT_PUBLIC_SITE_URL lipsește; sitemap-ul va fi gol până la configurarea domeniului.");
    return [];
  }

  const feedLastModified = getFeedInfo().lastModified;
  const lastModified = feedLastModified ? new Date(feedLastModified) : undefined;
  const stops = getStops();
  const staticPaths = [
    "/",
    "/planificator",
    "/harta",
    "/linii",
    "/statii",
    "/orare",
    "/alerte",
    "/despre",
    "/confidentialitate",
    "/cookies",
    "/licente",
    "/ghiduri",
  ];

  return [
    ...staticPaths.map((path) => ({
      url: `${siteUrl}${path}`,
      ...(lastModified ? { lastModified } : {}),
    })),
    ...getRoutes().flatMap((route) => {
      const slug = routeSlug(route);
      return [
        { url: `${siteUrl}/linii/${slug}`, ...(lastModified ? { lastModified } : {}) },
        { url: `${siteUrl}/orare/${slug}`, ...(lastModified ? { lastModified } : {}) },
      ];
    }),
    ...getGuides().map((guide) => ({
      url: `${siteUrl}/ghiduri/${guide.slug}`,
      ...(lastModified ? { lastModified } : {}),
    })),
    ...stops.map((stop) => ({
      url: `${siteUrl}/statii/${stopSlug(stop, stops)}`,
      ...(lastModified ? { lastModified } : {}),
    })),
  ];
}
