# Planificator traseu Brașov

Aplicație PWA statică pentru transport public în Brașov și Zona Metropolitană.
Proiectul este construit cu Next.js App Router, TypeScript, Tailwind CSS și
shadcn/ui. Producția generează un export static în `out/`.

## Pornire

```bash
corepack yarn install
corepack yarn dev
```

Pentru build și test:

```bash
corepack yarn lint
corepack yarn test
corepack yarn build
```

## Variabile de mediu

- `NEXT_PUBLIC_SITE_URL`: domeniul public complet al aplicației.
- `NEXT_PUBLIC_ADS_ENABLED`: `true` activează sloturile publicitare; implicit este
  dezactivat.
- `GTFS_URL`: URL-ul feedului GTFS static; nu este folosit pentru codul live.

## Datele GTFS

Feedul trebuie pus local în `data/gtfs/ratbv.zip` sau furnizat prin `GTFS_URL`.
Până la primirea unui feed oficial sau neoficial confirmat, datele sunt marcate ca
neoficiale.

## Reclame și consimțământ

Rândurile publicitare ocupă `10dvh`. Pe desktop sunt vizibile două sloturi, iar
pe mobil doar primul. Spațiul este rezervat cu dimensiune minimă pentru a evita
salturile de layout. Unitățile fixe ale unui furnizor nu se potrivesc neapărat cu
10dvh; aceasta trebuie aleasă explicit înainte de activarea reclamelor.

Bannerul de consimțământ este un mecanism simplu, extensibil către un CMP.
Scripturile publicitare nu se încarcă în implementarea curentă.

## Întrebări deschise

- URL-ul oficial sau comunitar de descărcare al feedului RATBV.
- Domeniul public final pentru canonical și OG.
- Furnizorul autorizat de geocodare și termenii API.
- Dimensiunea exactă și furnizorul unităților publicitare.
- Sursa oficială pentru textul și intervalele de alertă manuale.

## Riscuri

- Feedul comunitar poate avea calitate, acoperire sau licență neconfirmate.
- Adresele trebuie geocodate printr-un serviciu configurabil.
- Politicile locale privind reclame și cookie-uri necesită revizuire juridică.
- Datele live GTFS-Realtime nu sunt implementate în această versiune.
