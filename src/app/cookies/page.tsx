import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Politica de cookie-uri",
  description: "Proiect de politică de cookie-uri, în așteptarea revizuirii juridice.",
  path: "/cookies",
});

export default function CookiesPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <p className="mb-4 rounded-md border border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950">
        CIORNĂ — necesită revizuire juridică înainte de publicare.
      </p>
      <h1 className="mb-6 text-3xl font-bold">Cookie-uri</h1>
      <p>
        Aplicația nu folosește cookie-uri pentru datele de transport. Preferința
        de consimțământ este stocată în browser. Serviciile terțe pentru reclame
        nu sunt configurate.
      </p>
    </article>
  );
}
