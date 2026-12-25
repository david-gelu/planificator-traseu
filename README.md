# Planificator traseu Brașov

Aplicație web statică pentru transport public în Brașov și Zona Metropolitană,
construită cu Next.js App Router, TypeScript strict, Tailwind CSS și shadcn/ui.
Exportul de producție este generat în `out/` și poate fi găzduit pe Netlify.

## Cerințe și pornire locală

- Node.js `24.15.0` sau o versiune compatibilă.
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
- `GTFS_URL`: opțional, URL către o arhivă GTFS ZIP care înlocuiește sursa
  RATBV comunitară implicită.
- `GTFS_USE_MINI_FEED`: setează `true` numai pentru a rula explicit mini-feedul
  fictiv de dezvoltare, în lipsa unui URL sau a unei arhive locale.
- `NEXT_PUBLIC_GEOCODER_URL`: endpoint configurabil; implicit este Photon:
  `https://photon.komoot.io/api/`.
- `NEXT_PUBLIC_MAP_STYLE_LIGHT` / `NEXT_PUBLIC_MAP_STYLE_DARK`: stilurile vectoriale
  ale hărții; implicit OpenFreeMap (`positron` / `dark`). Aplicația nu folosește
  serverul de tile-uri `tile.openstreetmap.org`, nici local, nici în producție.

Nu configura `NEXT_PUBLIC_SITE_URL` până când domeniul public final nu este ales.
În lipsa lui, `sitemap.xml` este generat gol cu un avertisment explicit; nu
publica o versiune SEO până la configurarea domeniului.

## Hartă

Fundalul hărții folosește tile-uri vectoriale [OpenFreeMap](https://openfreemap.org),
randate cu MapLibre GL (fără cheie API). Peste fundal sunt desenate traseele GTFS,
numerele liniilor la capete și legenda. Segmentele paralele suprapuse sunt decalate
discret; trecerea cursorului afișează linia, iar click-ul pe traseu sau pe legendă o
selectează/deselectează. Atribuirea „OpenFreeMap © OpenMapTiles Data from
OpenStreetMap” apare în colțul hărții și pe `/licente`. Service worker-ul nu
memorează resurse de pe alte domenii, deci harta nu e disponibilă offline.

OpenFreeMap e gratuit și permite uz comercial, dar fără SLA. Pentru independență
poți rula propria instanță și seta `NEXT_PUBLIC_MAP_STYLE_*`. Dacă ai CSP în
`netlify.toml`, include domeniile stilului (`connect-src`, `img-src`) și `worker-src blob:`.

## GTFS și actualizarea datelor

Scriptul `scripts/build-gtfs.ts` citește în ordinea:

1. `GTFS_URL`, dacă este configurat;
2. `data/gtfs/ratbv.zip`, dacă există;
3. mini-feedul fictiv numai dacă `GTFS_USE_MINI_FEED=true`;
4. altfel, feedul GTFS comunitar RATBV găsit prin pagina Transitland.

Sursa implicită este
`https://github.com/szjozsef/osm2gtfs/raw/refs/heads/master/output/gtfs/ro-ratbv.zip`,
publicată pe [pagina feedului RATBV din Transitland](https://www.transit.land/feeds/f-ratbv~ro).
Este un feed comunitar neoficial, fără o licență declarată în fișierele lui, nu o
sursă oficială RATBV; provenința orelor trebuie confirmată înainte de lansarea cu reclame. La fiecare build se descarcă versiunea curentă; dacă descărcarea
eșuează, build-ul se oprește în loc să afișeze în tăcere date fictive. Mini-feedul
este numai pentru dezvoltare și teste explicite.

Rulare manuală:

```bash
corepack yarn build:gtfs
```

Rezultatul se scrie în `public/data/`: rute, stații, forme, indexuri
linie/stație, informații despre feed și pachetul de rutare cu nume care includ
hash. `manifest.json` indică fișierul curent pentru fiecare categorie. După
scrierea manifestului, scriptul șterge versiunile hash vechi ale acestor categorii
care nu mai sunt referite; fișierele necunoscute sunt păstrate. Scriptul
raportează problemele de calitate; fișiere critice lipsă sau feed gol opresc
build-ul. Pachetul de rutare este măsurat atât necomprimat, cât și comprimat cu
gzip.

Pentru actualizare în Netlify, feedul implicit se descarcă la build. Poți configura
`GTFS_URL` pentru o arhivă verificată diferită. Netlify nu programează singur
build-uri zilnice; automatizarea opțională de mai jos verifică întâi dacă datele
s-au schimbat, ca să nu declanșeze deploy-uri fără rost.

Workflow-ul `.github/workflows/update-ratbv-gtfs.yml` verifică feedul zilnic la
03:00 UTC și poate fi pornit manual din GitHub Actions. Dacă fișierele din
`public/data/` s-au schimbat, face commit și push pe `master`; fără schimbări nu
creează commit. Push-ul declanșează redeploy Netlify dacă repository-ul este
conectat la site. Workflow-ul folosește `GITHUB_TOKEN`; branch protection-ul
trebuie să permită push-uri de la GitHub Actions.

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

Interfața folosește componente shadcn/ui și o temă locală cu mod luminos,
întunecat și sistem; preferința este salvată în browser, fără `next-themes`.
Selectorul de dată/oră este PrimeReact Calendar într-un dialog shadcn/ui, cu
stiluri locale adaptate temei.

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
randează. Rândurile rămân vizibile în viewport, iar zona de conținut dintre ele
este cea care derulează. În prezent se afișează numai o promovare proprie, aprobată manual;
Scripturile de încărcare AdSense și Media.net sunt pregătite, dar nu se încarcă
implicit; Meta nu este integrat. AdSense se activează numai când
`NEXT_PUBLIC_ADS_ENABLED=true`, `NEXT_PUBLIC_GOOGLE_CMP_PUBLISHED=true` și
`NEXT_PUBLIC_ADSENSE_CLIENT_ID` conține un ID valid `ca-pub-...`. Media.net
necesită suplimentar `NEXT_PUBLIC_MEDIANET_CID` și
`NEXT_PUBLIC_MEDIANET_TCF_VENDOR_ID`, plus consimțământul TCF pentru scopul 1
și furnizorul Media.net (sau confirmarea că GDPR nu se aplică). Fără
configurația completă, scripturile rămân dezactivate, iar bannerul local
continuă să apară. Modificările acestor variabile publice necesită rebuild-ul
aplicației. Bannerul permite alegerea între reclame generale și acceptarea
personalizării după interese. Până la activarea unui furnizor, ambele opțiuni
afișează aceeași reclamă generală și aplicația nu colectează interese.

Dacă va fi conectat un furnizor, reclamele personalizate vor fi încărcate numai
după acceptul explicit; la refuz se vor afișa reclame generale/contextuale fără
cookie-uri publicitare. Furnizorul și datele prelucrate trebuie documentate în
politicile site-ului înainte de activare, cu posibilitatea de retragere a
consimțământului. Nu copia sau republica materiale publicitare ale altor
platforme fără permisiune. Toate materialele trebuie să rămână potrivite
publicului general; dacă nu pot fi controlate suficient categoriile unei rețele,
nu activa acea rețea. Promoțiile manuale trebuie aprobate înainte de afișare.

`10dvh` nu corespunde tuturor dimensiunilor standard de reclame. Înainte de
integrarea furnizorului, alege unități de dimensiune fixă și verifică overflow-ul
fără decuparea sau întinderea creativului. Două rânduri rezervate ocupă împreună
20% din înălțimea viewportului, inclusiv spațiul de deasupra hărții.

## PWA și accesibilitate

Layoutul se adaptează de la meniul lateral mobil, cu deschidere/închidere, la
sidebarul desktop retractabil cu pictograme vizibile; harta se redimensionează
în spațiul disponibil și nu depășește viewportul.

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

Feedul comunitar implicit este marcat clar ca neoficial și pagina `/despre`
afișează sursa, versiunea și valabilitatea importată. Licența indicată de
Transitland nu confirmă o licență pentru ore; datele de bază din OSM sunt ODbL. Verifică atribuirea și obligațiile
aplicabile înainte de publicare. Când sunt folosite date oficiale, menționează
„Date furnizate de RATBV S.A.” cu acordul/licența corespunzătoare. Paginile
`/confidentialitate` și `/cookies` sunt ciorne vizibile și cer revizuire
juridică înainte de lansare.

## Întrebări deschise

- Confirmarea calității și actualității feedului comunitar; acesta nu este un
  feed oficial RATBV, iar utilizarea lui comercială necesită confirmarea sursei și a drepturilor asupra orelor.
- Domeniul public principal pentru canonical, sitemap și redirecționări.
- Furnizorul de geocodare și termenii lui confirmați pentru utilizarea propusă.
- Dacă se adaugă un furnizor publicitar, revizuiește integrarea, politica de
  consimțământ/CMP și paginile de confidențialitate înainte de activare.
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

## Conținut editorial și actualizare automată

Paginile de linie, de stație și ghidurile combină date calculate din feedul GTFS
cu text scris de tine, ca să aibă conținut propriu (cerință pentru reclame).

- **Calculat automat la build:** rezumatul liniei (capete, durată, prima/ultima
  cursă, intervale, stații de schimb), programul pe linii al stației, `/ghiduri`.
- **Scris de tine:** `data/line-notes.json` (100–150 de cuvinte pe linie) și
  `data/stop-notes.json` (stațiile-nod). Pune `reviewed: true` ca textul să apară.
  Lista a ce mai ai de scris e în `data/CONTENT-TODO.md`.
- **Actualizare automată:** workflow-ul rulează `build:gtfs`, `build:worker`,
  `detect:changes` și `sync:content`. Când se schimbă traseul sau programul unei
  linii, notița ei primește `needsReview: true` și dispare de pe site până o
  recitești și pui `needsReview: false`. Linii noi primesc automat o intrare goală.
  Local: `yarn update:data`.
- **Alerte cu context:** în `data/alerts.json` poți adăuga `body` (text liber).
- **Reclame:** nu apar pe `/harta`, `/planificator`, `/favorite`, `/statii/*` și
  paginile juridice (`src/lib/ad-policy.ts`). Dacă folosești Auto ads AdSense,
  exclude aceleași căi și în contul AdSense.
