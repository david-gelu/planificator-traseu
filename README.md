# Planificator traseu Brașov

Aplicație web statică pentru transport public în Brașov și Zona Metropolitană,
construită cu Next.js App Router, TypeScript strict, Tailwind CSS și shadcn/ui.
Exportul de producție este generat în `out/` și poate fi găzduit pe Netlify.

## Cerințe și pornire locală

- Node.js `22.22.2` sau o versiune compatibilă.
- Corepack și Yarn 1.22.22 (versiunea este fixată în `packageManager`).

```bash
corepack enable
corepack yarn install
corepack yarn dev
```

Aplicația este disponibilă pe `http://localhost:3000`.

## Comenzi

```bash
corepack yarn build:gtfs  # generează fișierele GTFS statice
corepack yarn build:worker # bundle pentru worker-ul de rutare
corepack yarn test        # teste unitare Vitest
corepack yarn test:e2e    # teste browser Playwright
corepack yarn lint
corepack yarn build       # GTFS, worker și export Next.js în out/
```

## Variabile de mediu

Copiază `.env.example` în `.env.local` pentru dezvoltare:

- `NEXT_PUBLIC_SITE_URL`: domeniul public complet (necesar pentru URL-uri canonice
  absolute, sitemap cu URL-uri valide și metadata social completă).
- `GTFS_URL`: URL configurabil către o arhivă GTFS ZIP. Scriptul nu ghicește
  adresa de descărcare.
- `NEXT_PUBLIC_ADS_ENABLED`: `false` implicit; sloturile nu încarcă scripturi
  publicitare până când există un furnizor configurat și consimțământ.
- `NEXT_PUBLIC_GEOCODER_URL`: endpoint configurabil; implicit este Photon:
  `https://photon.komoot.io/api/`.

Nu configura `NEXT_PUBLIC_SITE_URL` până când domeniul public final nu este ales.
În lipsa lui, `sitemap.xml` este generat gol cu un avertisment explicit; nu
publica o versiune SEO până la configurarea domeniului.

## GTFS și actualizarea datelor

Scriptul `scripts/build-gtfs.ts` citește în ordinea:

1. `GTFS_URL`, dacă este configurat;
2. `data/gtfs/ratbv.zip`, dacă există;
3. mini-feedul fictiv inclus în script pentru dezvoltare, dacă nu există feed.

Feedul mini este exclusiv demonstrativ și nu reprezintă orarul real RATBV. Feedul
comunitar menționat de utilizator este neoficial; URL-ul concret al arhivei ZIP
nu este confirmat. Nu descărca date de la URL-uri presupuse.

Rulare manuală:

```bash
corepack yarn build:gtfs
```

Rezultatul se scrie în `public/data/`: rute, stații, forme, indexuri
linie/stație, informații despre feed și pachetul de rutare cu nume care includ
hash. `manifest.json` indică fișierul curent pentru fiecare categorie. Scriptul
raportează problemele de calitate; fișiere critice lipsă sau feed gol opresc
build-ul. Pachetul de rutare este măsurat atât necomprimat, cât și comprimat cu
gzip.

Pentru actualizare în Netlify, configurează `GTFS_URL` numai după ce ai confirmat
arhiva și dreptul de utilizare. Un build zilnic nu este activat automat. Folosește
un build hook programat doar după ce automatizarea verifică dacă conținutul
feedului s-a schimbat; planul Netlify gratuit are limite de minute/build-uri.

## Alerte manuale

Editează `data/alerts.json`. Fiecare alertă publicată poate conține:

```json
{
  "id": "identificator-stabil",
  "title": "Titlul anunțului",
  "lines": ["id-sau-număr-linie"],
  "period": "Perioada exactă din sursa anunțului",
  "sourceUrl": "URL-ul anunțului verificat"
}
```

Folosește numai intervale, linii și URL-uri verificate; nu inventa anunțuri.
Alerta apare pe pagina `/alerte`, pe pagina principală și pe detaliul liniilor
afectate.

## Orare, rutare și date live

Planificatorul execută nucleul RAPTOR în browser, într-un Web Worker bundlat la
build. Se încarcă leneș pe `/planificator`, împreună cu pachetul GTFS. Nucleul
suportă acces/egress pietonal, transferuri pietonale, până la patru schimburi,
calendarul serviciului și curse care trec de miezul nopții.

În această versiune, `scheduleOnlyProvider` este singurul provider activ. Pentru
GTFS-Realtime, adaugă un provider în `src/lib/live/` și, dacă furnizorul cere
chei/private credentials, un Netlify Function proxy cu cache și validare.
Aplicația statică nu trebuie să conțină secrete și nu implementează date live.

## Geocodare

Interfața apelează Photon numai după minimum 3 caractere și debounce de 400 ms.
Providerul poate fi schimbat prin `NEXT_PUBLIC_GEOCODER_URL`; textul căutat este
transmis furnizorului. Termenii curenți de utilizare, limitele și condițiile de
atribuire Photon trebuie verificați înainte de lansare. Selectarea unei adrese
aproximează cea mai apropiată stație din feed; nu este navigație pietonală.

## Reclame și consimțământ

Fiecare pagină rezervă câte un rând sus și jos, fiecare de `10dvh`. Pe desktop
fiecare rând are două sloturi; pe mobil al doilea slot este ascuns și nu se
randează. Reclamele sunt dezactivate implicit și nu există încă un furnizor sau
script publicitar configurat.

Consimțământul este salvat în `localStorage` cu fallback dacă stocarea este
indisponibilă. Nu încărca un script publicitar decât după acceptarea explicită a
consimțământului și configurarea furnizorului/CMP.

`10dvh` nu corespunde tuturor dimensiunilor standard de reclame. Înainte de
integrarea furnizorului, alege unități de dimensiune fixă și verifică overflow-ul
fără decuparea sau întinderea creativului. Două rânduri rezervate ocupă împreună
20% din înălțimea viewportului, inclusiv spațiul de deasupra hărții.

## PWA și accesibilitate

Manifestul este generat de Next.js. Service worker-ul memorează shell-ul,
fișierele JSON de date și resursele vizitate; paginile/orarele consultate pot fi
redeschise offline după prima încărcare online. Preferința `prefers-reduced-motion`
este respectată în CSS. Favoritele folosesc numai stocare locală neesențială.

## SEO și lansare

După alegerea domeniului:

1. setează `NEXT_PUBLIC_SITE_URL` în Netlify și reconstruiește;
2. verifică canonical-urile și `out/sitemap.xml`, apoi adaugă proprietatea în
   Google Search Console și Bing Webmaster Tools;
3. trimite sitemap-ul din instrumentele respective;
4. pentru IndexNow, generează o cheie, publică fișierul de verificare la rădăcina
   domeniului și notifică URL-urile schimbate numai după publicare;
5. obține linkuri locale prin pagini de parteneri, organizații și resurse locale
   relevante, fără directoare spam;
6. leagă domeniul în Netlify, confirmă DNS-ul și activează HTTPS;
7. setează redirectul către domeniul principal în Netlify după alegerea
   domeniului. Nu este configurat acum pentru că domeniul nu a fost furnizat.

Lighthouse nu a fost rulat în acest mediu; nu există scoruri reale raportabile.
Execută auditul mobil după publicarea unui preview Netlify cu domeniul configurat.

## Deploy Netlify

`netlify.toml` setează build-ul și publică directorul `out/`. Fișierele JSON cu
hash și resursele statice Next primesc cache lung; HTML-ul și service worker-ul
au revalidare la fiecare vizită. Configurează în interfața Netlify variabilele de
mediu necesare și domeniul propriu. Evită build-uri programate care nu verifică
mai întâi dacă feedul s-a schimbat.

## Atribuire și aspecte juridice

Până la confirmarea unui feed oficial, toate datele de dezvoltare sunt marcate
clar ca fictive/neoficiale. Când sunt folosite date oficiale, menționează
„Date furnizate de RATBV S.A.” cu acordul/licența corespunzătoare. Paginile
`/confidentialitate` și `/cookies` sunt ciorne vizibile și cer revizuire
juridică înainte de lansare.

## Întrebări deschise

- Fișierul GTFS RATBV ZIP și licența/permisiunea de reutilizare.
- Domeniul public principal pentru canonical, sitemap și redirecționări.
- Furnizorul de geocodare și termenii lui confirmați pentru utilizarea propusă.
- Furnizorul și unitățile publicitare; politica de consimțământ/CMP.
- Sursa oficială, textul și perioada alertelor.
- Adresa operatorului aplicației pentru solicitări privind confidențialitatea.
- Confirmarea validității feedului comunitar și a coordonatelor sale.

## Riscuri

- Feedul comunitar poate avea erori, acoperire incompletă ori licență
  neconfirmată.
- Geocodarea depinde de serviciu terț și de disponibilitatea/termenii acestuia.
- Reclamele și cookie-urile necesită furnizor, CMP și revizuire juridică.
- Nu există date live în această versiune.
- Sitemap-ul și URL-urile social/canonice absolute rămân incomplete fără
  `NEXT_PUBLIC_SITE_URL`.
