import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Confidențialitate",
  description:
    "Proiect de politică de confidențialitate, în așteptarea revizuirii juridice.",
  path: "/confidentialitate",
});

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <p className="mb-4 rounded-md border border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        CIORNĂ — necesită revizuire juridică înainte de publicare.
      </p>
      <h1 className="mb-6 text-3xl font-bold">Confidențialitate</h1>
      <p>
        Această aplicație este un proiect static. Favoritele sunt stocate numai
        local în browser; planificarea rutelor folosește datele descărcate
        pentru aplicație. Căutarea adreselor poate trimite textul introdus către
        furnizorul de geocodare configurat.
      </p>
      <h2 className="my-4 text-xl font-semibold">Publicitate</h2>
      <p>
        În prezent afișăm numai promovări proprii generale și nu transmitem date
        către rețele publicitare. Dacă o rețea va fi integrată, personalizarea
        după interese va fi permisă numai utilizatorilor care o acceptă
        explicit; cei care refuză vor primi reclame generale/contextuale.
        Furnizorul și datele pe care le procesează vor fi precizate înainte de
        activare.
      </p>
      <h2 className="my-4 text-xl font-semibold">Date de contact</h2>
      <p>
        Adresa responsabilului pentru solicitările privind datele nu a fost
        furnizată. Completați această secțiune și solicitați evaluarea juridică.
      </p>
    </article>
  );
}
