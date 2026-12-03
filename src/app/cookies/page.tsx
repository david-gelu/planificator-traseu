import type { Metadata } from "next";
import { CookiePreferencesButton } from "@/components/cookie-banner";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Politica de cookie-uri",
  description:
    "Proiect de politică de cookie-uri, în așteptarea revizuirii juridice.",
  path: "/cookies",
});

export default function CookiesPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-8">
      <p className="mb-4 rounded-md border border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        CIORNĂ — necesită revizuire juridică înainte de publicare.
      </p>
      <h1 className="mb-6 text-3xl font-bold">Cookie-uri</h1>
      <p>
        Aplicația folosește un cookie necesar, „sidebar_state”, pentru a păstra
        starea meniului lateral timp de 7 zile. Preferința pentru favorite și
        opțiunea de publicitate sunt păstrate în stocarea locală a browserului.
      </p>
      <h2 className="my-4 text-xl font-semibold">Reclame</h2>
      <p>
        Opțiunea „Acceptă personalizarea” permite, numai după integrarea unei
        rețele publicitare, folosirea cookie-urilor sau identificatorilor
        publicitari de către furnizor pentru a selecta reclame în funcție de
        interesele deduse din activitatea online. Dacă alegi „Doar reclame
        generale”, nu permitem această personalizare, iar reclamele trebuie să
        rămână generale/contextuale.
      </p>
      <p className="mt-3">
        În prezent nu este integrată nicio rețea publicitară Google, Meta sau
        alta; nu se colectează interese pentru reclame, iar ambele opțiuni
        afișează aceeași promovare proprie generală. Înainte de activarea unui
        furnizor, politica va fi actualizată cu serviciul folosit și datele
        prelucrate. Materialele publicitare trebuie să rămână potrivite
        publicului general; dacă setările furnizorului nu pot oferi control
        suficient asupra categoriilor, reclamele sale nu vor fi activate.
        Consimțământul poate fi schimbat oricând de aici:
      </p>
      <div className="mt-3">
        <CookiePreferencesButton />
      </div>
    </article>
  );
}
