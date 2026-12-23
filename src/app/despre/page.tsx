import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { getFeedInfo, getRoutes, getStops } from "@/lib/data";

export const metadata: Metadata = pageMetadata({
  title: "Despre proiect și date",
  description:
    "Informații despre proiectul independent și proveniența datelor.",
  path: "/despre",
});

export default function AboutPage() {
  const feed = getFeedInfo();
  const formatDate = (value: string | null) =>
    value && /^\d{8}$/.test(value)
      ? `${value.slice(6, 8)}.${value.slice(4, 6)}.${value.slice(0, 4)}`
      : "necunoscută";

  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Despre proiect</h1>
      <p className="mb-4">
        Acesta este un proiect informativ independent, fără afiliere cu RATBV.
        Datele provin dintr-un feed GTFS comunitar neoficial și pot conține
        diferențe față de traseele și orarele publicate de operator.
      </p>
      <p className="mb-4">
        Versiunea importată ({feed.version}) conține {getRoutes().length} linii
        și {getStops().length} stații. Valabilitatea declarată în feed:{" "}
        {formatDate(feed.startDate)} – {formatDate(feed.endDate)}.
      </p>
      <p className="mb-4">
        Sursă:{" "}
        <a
          className="underline"
          href="https://www.transit.land/feeds/f-ratbv~ro"
          rel="noreferrer"
        >
          feedul RATBV din Transitland
        </a>
        , publicat de comunitatea osm2gtfs. Feedul nu declară o licență proprie; datele de bază provin din OpenStreetMap (ODbL). Vezi pagina „Licențe și atribuiri”.
      </p>
      <a className="underline" href="https://ratbv.ro/" rel="noreferrer">
        Verifică informațiile oficiale pe site-ul RATBV
      </a>
    </article>
  );
}
