import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Licențe și atribuiri",
  description:
    "Sursele de date, serviciile externe și bibliotecile software folosite de aplicație, cu licențele lor.",
  path: "/licente",
});

const DATA_SOURCES = [
  {
    name: "OpenStreetMap",
    use: "Date de hartă și de rețea de transport (stații, trasee).",
    license: "Open Database License (ODbL) 1.0",
    notice: "© OpenStreetMap contributors",
    href: "https://www.openstreetmap.org/copyright",
  },
  {
    name: "OpenFreeMap",
    use: "Hărți vectoriale de fundal, servite prin MapLibre.",
    license: "Folosire comercială permisă, atribuire obligatorie",
    notice: "OpenFreeMap © OpenMapTiles Data from OpenStreetMap",
    href: "https://openfreemap.org",
  },
  {
    name: "OpenMapTiles",
    use: "Schema hărții vectoriale.",
    license: "Vezi licența OpenMapTiles",
    notice: "© OpenMapTiles",
    href: "https://openmaptiles.org/",
  },
  {
    name: "Photon (Komoot)",
    use: "Căutarea de adrese. Textul căutat este trimis serviciului.",
    license: "Date OpenStreetMap (ODbL); serviciu public fără garanții",
    notice: "Căutare adrese: Photon / © OpenStreetMap contributors",
    href: "https://photon.komoot.io",
  },
];

const SOFTWARE = [
  {
    name: "MapLibre GL JS",
    license: "BSD-3-Clause",
    href: "https://maplibre.org",
  },
  { name: "Next.js, React", license: "MIT", href: "https://nextjs.org" },
  { name: "PrimeReact, PrimeIcons", license: "MIT", href: "https://primereact.org" },
  { name: "Radix UI, shadcn/ui", license: "MIT", href: "https://ui.shadcn.com" },
  { name: "Lucide", license: "ISC", href: "https://lucide.dev" },
  { name: "Geist (font)", license: "SIL Open Font License 1.1", href: "https://vercel.com/font" },
];

export default function LicensesPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-4 text-3xl font-bold">Licențe și atribuiri</h1>
      <p className="mb-6 text-muted-foreground">
        Acest site este un proiect independent, fără afiliere cu RATBV S.A.
        Mai jos sunt sursele de date și serviciile pe care le folosim.
      </p>

      <h2 className="mb-3 text-xl font-semibold">Date și servicii</h2>
      <ul className="mb-8 grid gap-3">
        {DATA_SOURCES.map((item) => (
          <li key={item.name} className="rounded-lg border p-3 text-sm">
            <a className="font-semibold underline" href={item.href} rel="noreferrer">
              {item.name}
            </a>
            <p>{item.use}</p>
            <p className="text-muted-foreground">Licență / termeni: {item.license}</p>
            <p className="text-muted-foreground">Atribuire: {item.notice}</p>
          </li>
        ))}
      </ul>

      <h2 className="mb-3 text-xl font-semibold">Orare RATBV</h2>
      <p className="mb-8 text-sm">
        Liniile, stațiile și orele provin dintr-un feed GTFS comunitar
        neoficial (generat cu osm2gtfs). Feedul nu declară o licență proprie.
        Informațiile oficiale se găsesc pe{" "}
        <a className="underline" href="https://ratbv.ro/" rel="noreferrer">
          ratbv.ro
        </a>
        . Verifică orarele oficiale înainte de a călători.
      </p>

      <h2 className="mb-3 text-xl font-semibold">Software</h2>
      <ul className="grid gap-2 text-sm">
        {SOFTWARE.map((item) => (
          <li key={item.name} className="rounded-lg border p-3">
            <a className="font-medium underline" href={item.href} rel="noreferrer">
              {item.name}
            </a>{" "}
            <span className="text-muted-foreground">— {item.license}</span>
          </li>
        ))}
      </ul>
    </article>
  );
}
