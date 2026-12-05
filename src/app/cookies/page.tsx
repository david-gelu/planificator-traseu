import type { Metadata } from "next";
import { CookiePreferencesButton } from "@/components/cookie-preferences-button";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Politica de cookie-uri",
  description:
    "Ce cookie-uri, date stocate local și servicii externe folosim, în ce scop și cum îți poți gestiona alegerile.",
  path: "/cookies",
});

// TODO: înlocuiește cheile cu cele reale din aplicație.
const LOCAL_ITEMS = [
  {
    name: "sidebar_state",
    type: "Cookie",
    purpose: "Păstrează starea meniului lateral (deschis/închis).",
    duration: "7 zile",
    category: "Necesar",
  },
  {
    name: "theme",
    type: "localStorage",
    purpose: "Păstrează tema aleasă (luminoasă sau întunecată).",
    duration: "Până la ștergere",
    category: "Funcționalitate cerută de tine",
  },
  {
    name: "favorites",
    type: "localStorage",
    purpose: "Păstrează rutele și stațiile favorite.",
    duration: "Până la ștergere",
    category: "Funcționalitate cerută de tine",
  },
  {
    name: "ad-consent",
    type: "localStorage",
    purpose: "Reține alegerea ta privind reclamele.",
    duration: "Până la modificare",
    category: "Necesar (dovada alegerii tale)",
  },
];

const EXTERNAL_SERVICES = [
  {
    name: "OpenStreetMap",
    purpose: "Afișarea hărții.",
    data: "Adresa IP și zona de hartă cerută, trimise către serverele de hărți.",
  },
  {
    name: "Photon (Komoot)",
    purpose: "Căutarea de adrese și locuri.",
    data: "Textul pe care îl scrii în căutare și adresa IP.",
  },
  {
    name: "GitHub",
    purpose: "Descărcarea orarelor de transport public (GTFS) pentru Brașov.",
    data: "Adresa IP, la descărcarea fișierului de orare.",
  },
  {
    name: "Locația dispozitivului",
    purpose: "Afișarea poziției tale pe hartă și a stațiilor din apropiere.",
    data: "Doar dacă accepți cererea browserului. [Precizează dacă poziția rămâne doar în browser sau este trimisă unui serviciu.]",
  },
];

export default function CookiesPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-4 py-8">
      <p className="rounded-md border border-amber-400 bg-amber-50 p-3 font-semibold text-amber-950 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-200">
        CIORNĂ — necesită revizuire juridică înainte de publicare.
      </p>

      <h1 className="text-3xl font-bold">Politica de cookie-uri</h1>
      <p className="text-sm text-muted-foreground">
        Ultima actualizare: [ZZ.LL.AAAA]
      </p>
      <p>
        Operator: [NUME / DENUMIRE OPERATOR], contact: [EMAIL]. Aplicația nu are
        conturi de utilizator și nu are un server propriu care să îți
        stocheze datele.
      </p>

      <h2 className="mt-6 text-xl font-semibold">
        1. Ce păstrăm pe dispozitivul tău
      </h2>
      <p>
        Folosim un cookie și date păstrate local în browser (localStorage). Ele
        rămân pe dispozitivul tău și le poți șterge oricând din setările
        browserului.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-2">Nume</th>
              <th className="p-2">Tip</th>
              <th className="p-2">Scop</th>
              <th className="p-2">Durată</th>
              <th className="p-2">Categorie</th>
            </tr>
          </thead>
          <tbody>
            {LOCAL_ITEMS.map((item) => (
              <tr key={item.name} className="border-b align-top">
                <td className="p-2 font-mono">{item.name}</td>
                <td className="p-2">{item.type}</td>
                <td className="p-2">{item.purpose}</td>
                <td className="p-2">{item.duration}</td>
                <td className="p-2">{item.category}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-6 text-xl font-semibold">
        2. Servicii externe necesare funcționării
      </h2>
      <p>
        Pentru ca aplicația să funcționeze, browserul tău comunică direct cu
        servicii ale unor terți. Aceștia primesc inevitabil adresa ta IP și,
        după caz, datele din tabel, și le prelucrează conform propriilor
        politici.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-2">Serviciu</th>
              <th className="p-2">Scop</th>
              <th className="p-2">Ce primește</th>
            </tr>
          </thead>
          <tbody>
            {EXTERNAL_SERVICES.map((s) => (
              <tr key={s.name} className="border-b align-top">
                <td className="p-2 font-semibold">{s.name}</td>
                <td className="p-2">{s.purpose}</td>
                <td className="p-2">{s.data}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        De asemenea, furnizorul de găzduire a site-ului ([NUME HOSTING]) poate
        păstra în jurnalele serverului adresa IP a vizitatorilor, în scop de
        securitate și funcționare.
      </p>

      <h2 className="mt-6 text-xl font-semibold">3. Reclame</h2>
      <p>
        În prezent nu sunt conectate Google AdSense sau Media.net; aplicația
        afișează doar promovări proprii, generale. Dacă aceste rețele vor fi
        activate, politica și opțiunile de consimțământ vor fi actualizate
        înainte de activare. Aceste servicii pot folosi cookie-uri,
        identificatori sau tehnologii similare pentru afișare, măsurare și
        prevenirea fraudelor, iar Google le poate folosi și pentru
        personalizare.
      </p>
      <ul className="list-disc space-y-1 pl-6">
        <li>
          Dacă aceste rețele vor fi activate, în Spațiul Economic European,
          Regatul Unit și Elveția, opțiunea de refuz va fi la fel de ușor de
          accesat ca opțiunea de acceptare, printr-un mesaj de consimțământ.
        </li>
        <li>
          La refuz, comportamentul reclamelor va depinde de configurarea
          platformei de consimțământ. [Completează înainte de activare dacă
          reclamele sunt oprite sau nepersonalizate.]
        </li>
        <li>
          Dacă Media.net va fi activat, poate afișa reclame contextuale,
          selectate în funcție de conținutul paginii. [Verifică în politica lor
          dacă și în ce condiții folosesc cookie-uri sau identificatori.]
        </li>
      </ul>
      <p>
        Mai multe despre cum folosește Google datele în reclame:{" "}
        <a
          className="underline"
          href="https://policies.google.com/technologies/partner-sites"
          target="_blank"
          rel="noopener noreferrer"
        >
          policies.google.com/technologies/partner-sites
        </a>
        . Poți controla personalizarea reclamelor Google din{" "}
        <a
          className="underline"
          href="https://adssettings.google.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          Setările pentru reclame
        </a>
        . Politica Media.net: [LINK POLITICĂ MEDIA.NET].
      </p>

      <h2 className="mt-6 text-xl font-semibold">
        4. Cum îți gestionezi alegerile
      </h2>
      <p>
        Îți poți schimba oricând preferința locală pentru reclame. Momentan,
        aceasta nu activează servicii publicitare terțe. După publicarea Google
        CMP, butonul va deschide și mesajul Google pentru modificarea sau
        retragerea consimțământului.
      </p>
      <div>
        <CookiePreferencesButton />
      </div>

      <h2 className="mt-6 text-xl font-semibold">5. Drepturile tale</h2>
      <p>
        Pentru datele prelucrate de noi sau de partenerii de reclame, ai
        drepturile prevăzute de GDPR (acces, ștergere, opoziție etc.). Ne poți
        scrie la [EMAIL], iar plângerile pot fi adresate Autorității Naționale
        de Supraveghere a Prelucrării Datelor cu Caracter Personal (ANSPDCP).
      </p>
    </article>
  );
}