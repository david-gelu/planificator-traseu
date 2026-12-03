import Link from "next/link";
import { getStops, stopSlug } from "@/lib/data";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Stații RATBV în Brașov",
  description: "Caută stațiile RATBV și liniile care opresc în zonă.",
  path: "/statii",
});

export default function StopsPage() {
  const stops = getStops();
  return (
    <div className="mx-auto max-w-5xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Stații RATBV</h1>
      <ul className="grid gap-2 sm:grid-cols-2">
        {stops.map((stop) => (
          <li key={stop.id} className="rounded-lg border p-3">
            <Link className="font-medium underline" href={`/statii/${stopSlug(stop, stops)}`}>
              {stop.name}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
