import type { Metadata } from "next";
import { FavoriteList } from "@/components/favorite-list";
import { getRoutes, getStops } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Favorite",
    description: "Liniile și stațiile RATBV salvate în acest browser.",
    path: "/favorite",
  }),
  robots: { index: false, follow: true },
};

export default function FavoritesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Favorite</h1>
      <FavoriteList routes={getRoutes()} stops={getStops()} />
    </div>
  );
}
