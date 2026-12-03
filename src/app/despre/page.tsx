import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Despre proiect și date",
  description: "Informații despre proiectul independent și proveniența datelor.",
  path: "/despre",
});

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="mb-6 text-3xl font-bold">Despre proiect</h1>
      <p className="mb-4">
        Acesta este un proiect informativ independent, fără afiliere declarată cu
        operatorul. Datele de test afișate momentan provin dintr-un mini-feed
        fictiv pentru dezvoltare și nu reprezintă orarul real RATBV.
      </p>
      <p className="mb-4">
        Când sunt folosite date oficiale, atribuirea va menționa „Date furnizate
        de RATBV S.A.”. Datele comunitare vor fi marcate clar ca neoficiale.
      </p>
      <a className="text-sky-700 underline" href="https://ratbv.ro/" rel="noreferrer">
        Site-ul RATBV
      </a>
    </article>
  );
}
