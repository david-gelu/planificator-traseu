import "server-only";
import { dataChanges, changeTypeLabels } from "./changes";
import { getFeedInfo, getRoutes, getRoutingPackage, getStops, routeSlug } from "./data";
import {
  classifyDate,
  directConnections,
  linesAtStopNames,
  stopIdsByName,
  topInterchanges,
  type Connection,
} from "./guide-facts";
import { formatClock, formatDateRo, minutesText, ro, stopsText } from "./line-stats";
import { getLineSummary, getRepresentativeDates } from "./line-summary";

export interface GuideTable {
  headers: string[];
  rows: string[][];
}

export interface GuideSection {
  heading: string;
  paragraphs?: string[];
  list?: string[];
  table?: GuideTable;
  links?: Array<{ label: string; href: string }>;
}

export interface Guide {
  slug: string;
  title: string;
  description: string;
  intro: string;
  sections: GuideSection[];
}

export const GUIDE_DISCLAIMER =
  "Informațiile din acest ghid sunt calculate din feedul GTFS comunitar, neoficial, folosit de aplicație. Nu provin de la RATBV. Verifică orarele și anunțurile oficiale pe ratbv.ro înainte de a călători.";

const CENTER = "Livada Poștei";
const STATION = "Terminal Gară";

function clock(seconds: number) {
  const text = formatClock(seconds);
  return seconds >= 24 * 3600 ? `${text}*` : text;
}

function connectionTable(connections: Connection[]): GuideTable {
  return {
    headers: ["Linia", "Durată", "Prima plecare", "Ultima plecare", "Curse"],
    rows: connections.map((item) => [
      item.shortName,
      `~${minutesText(item.minutes)}`,
      clock(item.first),
      clock(item.last),
      String(item.trips),
    ]),
  };
}

function lineLinks(shortNames: string[]) {
  const routes = getRoutes();
  return shortNames.flatMap((shortName) => {
    const route = routes.find((item) => item.shortName === shortName);
    return route
      ? [{ label: `Linia ${shortName}`, href: `/linii/${routeSlug(route)}` }]
      : [];
  });
}

function build(): Guide[] {
  const routing = getRoutingPackage();
  const routes = getRoutes();
  const stops = getStops();
  const dates = getRepresentativeDates();
  const weekday = dates.weekday;
  const weekdayNote = weekday
    ? `Orele și numărul de curse sunt pentru o zi lucrătoare reprezentativă (${formatDateRo(weekday)}). * înseamnă o cursă după miezul nopții.`
    : "";
  const endDate = getFeedInfo().endDate;
  const validity = endDate
    ? `Feedul curent este valabil până la ${formatDateRo(endDate.replace(/-/g, ""))}.`
    : "";

  const from = (name: string) => stopIdsByName(stops, [name]);
  const connect = (a: string, b: string) =>
    directConnections(routing, routes, from(a), from(b), weekday);

  // 1. Poiana Brașov
  const poianaLines = linesAtStopNames(routing, routes, stops, ["Poiana Brașov"]);
  const poianaFromCenter = connect(CENTER, "Poiana Brașov");
  const poianaFromStation = connect(STATION, "Poiana Brașov");

  // 2. Gară → centru
  const toCenter = connect(STATION, CENTER);
  const toCityHall = connect(STATION, "Primărie");

  // 3. Spitale
  const hospitalNames = Array.from(
    new Set(stops.map((stop) => stop.name).filter((name) => /^Spital/i.test(name))),
  ).sort((a, b) => a.localeCompare(b, "ro"));
  const hospitals = hospitalNames.map((name) => ({
    name,
    lines: linesAtStopNames(routing, routes, stops, [name]),
  }));

  // 4. Noduri de transfer
  const hubs = topInterchanges(routing, routes, stops, 10);

  // 6. Sărbători
  const today = new Date();
  const todayKey = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, "0")}${String(today.getDate()).padStart(2, "0")}`;
  const holidays: Array<[string, string]> = [
    ["20261225", "Crăciun, ziua 1"],
    ["20261226", "Crăciun, ziua 2"],
    ["20270101", "Anul Nou"],
    ["20270102", "A doua zi de Anul Nou"],
    ["20270124", "Ziua Unirii Principatelor Române"],
    ["20270501", "Ziua Muncii"],
    ["20270601", "Ziua Copilului"],
    ["20270815", "Adormirea Maicii Domnului"],
    ["20271130", "Sfântul Andrei"],
    ["20271201", "Ziua Națională a României"],
    ["20271225", "Crăciun, ziua 1"],
    ["20271226", "Crăciun, ziua 2"],
  ];
  const allDates = new Set(Object.values(routing.serviceDates).flat());
  const holidayRows = holidays
    .filter(([date]) => date >= todayKey && allDates.has(date))
    .slice(0, 8)
    .map(([date, name]) => {
      const result = classifyDate(routing, date, dates);
      return [
        formatDateRo(date),
        name,
        result.kind === "diferit" ? "program diferit" : `ca într-o ${result.kind}`,
        String(result.trips),
      ];
    });

  // 8. Schimbări recente
  const recent = dataChanges.slice(0, 6);

  const guides: Guide[] = [
    {
      slug: "poiana-brasov-cu-autobuzul",
      title: "Cum ajungi la Poiana Brașov cu autobuzul",
      description:
        "Liniile care ajung la Poiana Brașov, durata călătoriei din centru și de la Gară și programul pe zile lucrătoare, calculate din orarele feedului.",
      intro: `Poiana Brașov este deservită de ${poianaLines.length ? `liniile ${poianaLines.join(", ")}` : "mai multe linii"} în feedul actual. Mai jos găsești, pentru plecările din centru (${CENTER}) și de la Gară, cât durează drumul și în ce interval circulă autobuzele.`,
      sections: [
        {
          heading: `De la ${CENTER}`,
          paragraphs: poianaFromCenter.length
            ? [weekdayNote]
            : [`În feedul actual nu există o linie directă de la ${CENTER} la Poiana Brașov. Folosește planificatorul pentru variante cu schimb.`],
          table: poianaFromCenter.length ? connectionTable(poianaFromCenter) : undefined,
          links: lineLinks(poianaFromCenter.map((item) => item.shortName)),
        },
        {
          heading: `De la ${STATION}`,
          paragraphs: poianaFromStation.length
            ? [weekdayNote]
            : [`Nu există o linie directă de la ${STATION} la Poiana Brașov în feedul actual. Cea mai simplă variantă este să faci un schimb în centru; planificatorul îți arată combinațiile posibile.`],
          table: poianaFromStation.length ? connectionTable(poianaFromStation) : undefined,
          links: lineLinks(poianaFromStation.map((item) => item.shortName)),
        },
        {
          heading: "Sfaturi practice",
          list: [
            "Verifică ultima plecare spre oraș înainte de a urca: seara intervalele se pot lărgi.",
            "În weekend și în perioadele aglomerate programul poate fi diferit; vezi și ghidul despre programul de sărbători.",
            "Dacă pleci dintr-o altă zonă a orașului, introdu stația de plecare în planificator; el combină automat liniile și schimburile.",
          ],
          links: [
            { label: "Planificator de călătorii", href: "/planificator" },
            { label: "Programul în zilele de sărbătoare", href: "/ghiduri/program-de-sarbatori" },
          ],
        },
        { heading: "Despre aceste date", paragraphs: [validity, GUIDE_DISCLAIMER].filter(Boolean) },
      ],
    },
    {
      slug: "de-la-gara-in-centru",
      title: "De la Gară în centru: ce autobuze poți lua",
      description:
        "Liniile directe de la Terminal Gară spre Livada Poștei și Primărie, cu durata călătoriei, prima și ultima plecare.",
      intro: `Terminal Gară este una dintre cele mai folosite stații de pornire. Ghidul arată liniile directe spre două puncte din centru, ${CENTER} și Primărie, așa cum apar în feedul actual.`,
      sections: [
        {
          heading: `Spre ${CENTER}`,
          paragraphs: toCenter.length ? [weekdayNote] : ["Nu există linii directe între cele două stații în feedul actual."],
          table: toCenter.length ? connectionTable(toCenter) : undefined,
          links: lineLinks(toCenter.map((item) => item.shortName)),
        },
        {
          heading: "Spre Primărie",
          paragraphs: toCityHall.length ? [] : ["Nu există linii directe între cele două stații în feedul actual."],
          table: toCityHall.length ? connectionTable(toCityHall) : undefined,
          links: lineLinks(toCityHall.map((item) => item.shortName)),
        },
        {
          heading: "Cum alegi",
          list: [
            "Dacă două linii au aproximativ aceeași durată, ia-o pe cea cu plecare mai apropiată: vezi orarul complet al liniei.",
            "Pentru o destinație care nu e pe o linie directă, folosește planificatorul, care caută și variante cu schimb.",
          ],
          links: [{ label: "Planificator de călătorii", href: "/planificator" }],
        },
        { heading: "Despre aceste date", paragraphs: [validity, GUIDE_DISCLAIMER].filter(Boolean) },
      ],
    },
    {
      slug: "autobuze-spre-spitale",
      title: "Autobuze spre spitalele din Brașov",
      description:
        "Stațiile cu nume de spital și liniile care le deservesc, ca să știi cu ce autobuz ajungi.",
      intro:
        "Dacă ai o programare la spital sau mergi într-o vizită, ghidul listează stațiile al căror nume începe cu „Spital” și liniile care opresc în ele, conform feedului.",
      sections: [
        {
          heading: "Stații și linii",
          paragraphs: [
            "O stație cu numele spitalului poate fi la câteva minute de mers pe jos de intrarea căutată. Verifică locația exactă pe hartă înainte de plecare.",
          ],
          table: {
            headers: ["Stație", "Linii care opresc aici"],
            rows: hospitals.map((item) => [item.name, item.lines.join(", ") || "–"]),
          },
          links: [{ label: "Harta rețelei", href: "/harta" }, { label: "Toate stațiile", href: "/statii" }],
        },
        { heading: "Despre aceste date", paragraphs: [validity, GUIDE_DISCLAIMER].filter(Boolean) },
      ],
    },
    {
      slug: "noduri-de-transfer",
      title: "Cele mai importante noduri de transfer din Brașov",
      description:
        "Stațiile prin care trec cele mai multe linii, ideale pentru schimburi între autobuze.",
      intro:
        "Când nu există o linie directă, cel mai simplu este să schimbi autobuzul într-o stație prin care trec multe linii. Acestea sunt primele zece stații după numărul de linii din feed.",
      sections: [
        {
          heading: "Top 10 stații după numărul de linii",
          table: {
            headers: ["Stație", "Nr. linii", "Linii"],
            rows: hubs.map((hub) => [
              hub.name,
              String(hub.lines.length),
              hub.lines.slice(0, 14).join(", ") + (hub.lines.length > 14 ? ", …" : ""),
            ]),
          },
        },
        {
          heading: "Cum le folosești",
          list: [
            "Alege un nod apropiat de destinație, nu doar unul mare: contează și cât mergi pe jos între stații.",
            "Planificatorul propune automat schimburi și afișează porțiunile parcurse pe jos.",
          ],
          links: [{ label: "Planificator de călătorii", href: "/planificator" }],
        },
        { heading: "Despre aceste date", paragraphs: [validity, GUIDE_DISCLAIMER].filter(Boolean) },
      ],
    },
    {
      slug: "cum-citesti-orarul",
      title: "Cum citești orarul unei linii",
      description:
        "Ce înseamnă prima și ultima plecare, intervalul dintre curse, sensurile și cursele de după miezul nopții în paginile de linie.",
      intro:
        "Paginile de linie și de orare conțin mai multe informații decât lista de ore. Ghidul explică fiecare element, ca să găsești repede ce îți trebuie.",
      sections: [
        {
          heading: "Sensurile liniei",
          paragraphs: [
            "O linie are două sensuri, între cele două capete ale traseului. Programul poate fi diferit pe fiecare sens, de aceea tabelul din pagina liniei le afișează separat.",
          ],
        },
        {
          heading: "Zile lucrătoare, sâmbătă, duminică",
          paragraphs: [
            "Feedul împarte programul în trei tipuri de zi. Tabelul de pe pagina liniei folosește câte o zi reprezentativă din următoarele șase săptămâni, aleasă astfel încât să nu fie o zi cu program redus.",
            "Sărbătorile legale pot avea program diferit. Vezi ghidul despre programul de sărbători ca să afli ce arată feedul pentru fiecare zi.",
          ],
          links: [{ label: "Programul în zilele de sărbătoare", href: "/ghiduri/program-de-sarbatori" }],
        },
        {
          heading: "Prima și ultima plecare",
          paragraphs: [
            "Sunt orele la care pleacă prima și ultima cursă din capătul de referință al sensului. Pentru o stație de pe traseu, adaugă timpul de parcurs până acolo. Orele marcate cu * sunt după miezul nopții.",
          ],
        },
        {
          heading: "Intervalul dintre curse",
          paragraphs: [
            "Intervalul este mediana pauzelor dintre plecări în trei benzi: dimineața (06:00–09:00), în timpul zilei (09:00–16:00) și seara (16:00–20:00). O valoare de 20 de minute înseamnă că, în mod obișnuit, un autobuz pleacă din douăzeci în douăzeci de minute, nu că fiecare pauză e exact aceeași.",
          ],
        },
        {
          heading: "Orarul complet și planificatorul",
          paragraphs: [
            "Pentru ora exactă la care pleacă fiecare cursă, deschide orarul complet al liniei. Pentru a ajunge dintr-un loc în altul, mai ales cu schimburi, folosește planificatorul.",
          ],
          links: [
            { label: "Toate orarele", href: "/orare" },
            { label: "Planificator de călătorii", href: "/planificator" },
          ],
        },
        { heading: "Despre aceste date", paragraphs: [GUIDE_DISCLAIMER] },
      ],
    },
    {
      slug: "program-de-sarbatori",
      title: "Programul autobuzelor în zilele de sărbătoare",
      description:
        "Ce program arată feedul pentru zilele libere legale din următorul an: ca într-o zi lucrătoare, sâmbătă sau duminică.",
      intro:
        "Un autobuz poate circula în sărbători după programul de duminică, de sâmbătă sau după unul special. Tabelul compară, pentru zilele libere cu dată fixă, numărul de curse din feed cu cel al zilelor obișnuite.",
      sections: [
        {
          heading: "Ce arată feedul pentru zilele libere",
          paragraphs: [
            "„Ca într-o zi lucrătoare” înseamnă că feedul are același număr de curse ca într-o zi obișnuită de lucru, adică nu conține o excepție pentru sărbătoare. Asta nu înseamnă neapărat că RATBV circulă normal: este posibil ca feedul să nu fi fost actualizat cu excepțiile. Verifică întotdeauna anunțurile oficiale.",
          ],
          table: holidayRows.length
            ? {
                headers: ["Data", "Sărbătoarea", "Program în feed", "Curse în rețea"],
                rows: holidayRows,
              }
            : undefined,
        },
        {
          heading: "Sărbători cu dată variabilă",
          paragraphs: [
            "Paștele și Rusaliile se schimbă de la an la an, deci nu sunt incluse în tabel. Pentru ele, consultă anunțurile RATBV și pagina de alerte a aplicației.",
          ],
          links: [{ label: "Alerte și actualizări", href: "/alerte" }],
        },
        { heading: "Despre aceste date", paragraphs: [validity, GUIDE_DISCLAIMER].filter(Boolean) },
      ],
    },
    {
      slug: "cum-folosesti-planificatorul",
      title: "Cum folosești planificatorul de călătorii",
      description:
        "Pași pentru a găsi o variantă de călătorie cu autobuzul: stații, dată și oră, modul „Plec la”/„Ajung până la”, locația ta și citirea rezultatelor.",
      intro:
        "Planificatorul caută variante de călătorie între două puncte din Brașov și împrejurimi, inclusiv cu schimburi între linii și porțiuni parcurse pe jos.",
      sections: [
        {
          heading: "Pas cu pas",
          list: [
            "Alege stația de plecare și destinația. Poți căuta după numele stației sau, cu butonul de căutare a adresei, după o adresă.",
            "Apasă „Folosește locația mea” dacă vrei să pornești de unde te afli; browserul îți va cere permisiunea.",
            "Alege data și ora în câmpul „Dată și oră”.",
            "În „Mod de călătorie” alege „Plec la” (cauți variante care pleacă după ora aleasă) sau „Ajung până la” (cauți variante care ajung la destinație până la ora aleasă).",
            "Apasă „Caută variante”.",
          ],
        },
        {
          heading: "Cum citești rezultatele",
          paragraphs: [
            "Fiecare variantă arată orele de plecare și de sosire, numărul de schimburi și segmentele: cu ce linie mergi, în ce stație cobori și cât mergi pe jos între stații. Apasă „Arată varianta N pe hartă” ca să o vezi pe hartă.",
            "Planificatorul propune variante cu până la patru schimburi. Dacă nu găsește nimic, încearcă o altă oră sau alte stații apropiate.",
          ],
        },
        {
          heading: "Limite de știut",
          list: [
            "Calculul folosește orele din feed, nu poziția în timp real a autobuzelor.",
            "Căutarea adreselor folosește serviciul Photon (bazat pe OpenStreetMap); textul introdus este trimis acelui serviciu.",
            "Datele sunt neoficiale; verifică programul pe ratbv.ro pentru o călătorie importantă.",
          ],
          links: [{ label: "Deschide planificatorul", href: "/planificator" }],
        },
        { heading: "Despre aceste date", paragraphs: [GUIDE_DISCLAIMER] },
      ],
    },
    {
      slug: "schimbari-de-program",
      title: "Schimbări de traseu și program: cum le afli",
      description:
        "Cum detectează aplicația schimbările de linii, trasee și orare și unde le vezi: pagina de alerte și numărul din meniu.",
      intro:
        "Rețeaua se schimbă: apar linii noi, traseele se modifică, orele se ajustează. Aplicația compară automat fiecare actualizare a feedului cu cea anterioară și te anunță.",
      sections: [
        {
          heading: "Ce urmărește aplicația",
          list: [
            "Linii adăugate, eliminate sau redenumite.",
            "Trasee modificate (stații sau geometrie).",
            "Programe modificate (orele curselor sau zilele de circulație).",
            "Actualizări ale algoritmului de planificare și ale pachetului de date.",
          ],
        },
        {
          heading: "Cele mai recente modificări",
          paragraphs: recent.length
            ? undefined
            : ["De la ultima verificare nu au fost detectate modificări ale datelor."],
          list: recent.length
            ? recent.map(
                (change) =>
                  `${new Intl.DateTimeFormat("ro-RO", { dateStyle: "medium", timeZone: "Europe/Bucharest" }).format(new Date(change.detectedAt))} — ${changeTypeLabels[change.type]}: ${change.title}${change.lines.length ? ` (linii: ${change.lines.join(", ")})` : ""}`,
              )
            : undefined,
          links: [{ label: "Pagina de alerte", href: "/alerte" }],
        },
        {
          heading: "Cum rămâi la curent",
          paragraphs: [
            "Numărul roșu de lângă „Alerte” din meniu arată câte anunțuri active și modificări recente există. Modificările sunt detectate automat, nu sunt anunțuri oficiale RATBV.",
          ],
        },
        { heading: "Despre aceste date", paragraphs: [GUIDE_DISCLAIMER] },
      ],
    },
  ];

  // ---- secțiuni suplimentare, calculate din feed + explicații ----
  const stopNames = new Map(stops.map((stop) => [stop.id, stop.name]));
  const routeByShort = (shortName: string) => routes.find((route) => route.shortName === shortName);
  const pathNames = (shortName: string, directionId = 0) => {
    const route = routeByShort(shortName);
    if (!route) return [] as string[];
    const groups = new Map<string, string[]>();
    for (const trip of routing.trips) {
      if (trip.routeId !== route.id || trip.directionId !== directionId) continue;
      groups.set(trip.stopIds.join(">"), trip.stopIds);
    }
    const counts = new Map<string, number>();
    for (const trip of routing.trips) {
      if (trip.routeId !== route.id || trip.directionId !== directionId) continue;
      const key = trip.stopIds.join(">");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const best = Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0];
    if (!best) return [];
    return (groups.get(best[0]) ?? [])
      .map((id) => stopNames.get(id) ?? id)
      .filter((name, index, all) => name !== all[index - 1]);
  };
  const lineSentences = (shortName: string) => {
    const route = routeByShort(shortName);
    return route ? (getLineSummary(route.id)?.sentences ?? []) : [];
  };

  const platformCounts = new Map<string, number>();
  for (const stop of stops) {
    if ((routing.stopLines[stop.id]?.length ?? 0) > 0) {
      platformCounts.set(stop.name, (platformCounts.get(stop.name) ?? 0) + 1);
    }
  }
  const multiPlatform = Array.from(platformCounts.entries()).filter(([, count]) => count > 1);
  const biggestStations = multiPlatform.sort((a, b) => b[1] - a[1]).slice(0, 5);

  const lineHospitalCount = new Map<string, number>();
  for (const hospital of hospitals) {
    for (const line of hospital.lines) lineHospitalCount.set(line, (lineHospitalCount.get(line) ?? 0) + 1);
  }
  const multiHospitalLines = Array.from(lineHospitalCount.entries())
    .filter(([, count]) => count > 1)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ro", { numeric: true }))
    .slice(0, 8);
  const busiestHospital = [...hospitals].sort((a, b) => b.lines.length - a.lines.length)[0];

  const line4 = getLineSummary(routeByShort("4")?.id ?? "")?.stats.directions[0];
  const line4Weekday = line4?.days.weekday;

  const extras: Record<string, GuideSection[]> = {
    "poiana-brasov-cu-autobuzul": [
      {
        heading: "Cum arată drumul",
        paragraphs: [
          pathNames("20").length
            ? `Linia 20 face legătura directă dintre centru și stațiune. Pe sensul spre Poiana Brașov trece prin ${pathNames("20").join(", ")}. Sunt ${stopsText(pathNames("20").length)}, deci autobuzul oprește rar și drumul e mai rapid decât la o linie urbană obișnuită.`
            : "Liniile spre Poiana Brașov au mai puține stații decât cele urbane, deci drumul merge repede.",
          "Pentru că traseul urcă în afara orașului, intervalele dintre curse sunt mai lungi decât în oraș. De aceea contează să știi ora exactă a plecării, nu doar „cam când vine un autobuz”.",
        ],
      },
      {
        heading: "Programul liniei 20",
        paragraphs: lineSentences("20"),
        links: lineLinks(["20"]),
      },
      {
        heading: "Întrebări frecvente",
        list: [
          "Pot ajunge seara? Verifică ultima plecare din Poiana Brașov spre oraș, nu doar pe cea din centru. Orele sunt în orarul complet al liniei, pe sensul opus.",
          "Trebuie să schimb autobuzul? Dacă pleci din centru, linia 20 merge direct. Din alte zone ale orașului, planificatorul îți arată cea mai simplă combinație, de obicei cu un schimb în centru.",
          "Informații despre bilete și abonamente? Acestea sunt stabilite de RATBV; aplicația nu le afișează. Le găsești pe site-ul operatorului.",
        ],
      },
    ],
    "de-la-gara-in-centru": [
      {
        heading: "Cum arată drumul cu linia 4",
        paragraphs: [
          pathNames("4").length
            ? `Linia 4 pornește din Terminal Gară și trece prin ${pathNames("4").slice(1, -1).join(", ")}, apoi ajunge la ${pathNames("4")[pathNames("4").length - 1]}. Pe sensul acesta sunt ${stopsText(pathNames("4").length)}.`
            : "Linia 4 leagă Terminal Gară de centru.",
          "Primărie și Livada Poștei sunt stații apropiate pe același traseu, dar nu sunt aceleași stații. Primărie e o oprire intermediară; Livada Poștei este un nod mare, unde multe linii își au capătul.",
        ],
        links: lineLinks(["4"]),
      },
      {
        heading: "Programul liniei 4",
        paragraphs: lineSentences("4"),
      },
      {
        heading: "Primărie sau Livada Poștei?",
        paragraphs: [
          `În feed, la Primărie opresc ${ro(linesAtStopNames(routing, routes, stops, ["Primărie"]).length, "linie", "linii", "linii")}, iar la Livada Poștei ${ro(linesAtStopNames(routing, routes, stops, [CENTER]).length, "linie", "linii", "linii")}. Dacă destinația ta e în centru, alege stația cea mai apropiată pe hartă; dacă urmează un schimb, Livada Poștei are mai multe variante.`,
        ],
        links: [
          { label: "Stația Primărie", href: "/statii/primarie" },
          { label: "Stația Livada Poștei", href: "/statii/livada-postei" },
        ],
      },
    ],
    "autobuze-spre-spitale": [
      {
        heading: "Cum alegi stația potrivită",
        paragraphs: [
          busiestHospital
            ? `Stația cu cele mai multe linii dintre cele de mai sus este ${busiestHospital.name}, cu ${ro(busiestHospital.lines.length, "linie", "linii", "linii")}. Asta nu înseamnă neapărat că e cea mai aproape de intrarea căutată de tine, ci doar că ai mai multe variante de autobuz.`
            : "",
          "Dacă ai o programare la o oră fixă, alege varianta cu un autobuz mai devreme decât strictul necesar și ia în calcul mersul pe jos de la stație la intrare. Pentru persoane cu mobilitate redusă, verifică înainte pe hartă cât e de la stație până la intrarea dorită.",
        ].filter(Boolean),
      },
      {
        heading: "Linii care ajung la mai multe spitale",
        paragraphs: multiHospitalLines.length
          ? ["Unele linii opresc la stații de spital diferite, utile dacă îți schimbi planul pe parcurs sau dacă mergi între două unități."]
          : ["În feedul actual nu există linii care să oprească la mai multe stații cu nume de spital."],
        table: multiHospitalLines.length
          ? {
              headers: ["Linia", "Stații de spital pe traseu"],
              rows: multiHospitalLines.map(([line, count]) => [line, String(count)]),
            }
          : undefined,
      },
      {
        heading: "Înainte să pleci",
        list: [
          "Pune numele stației de spital ca destinație în planificator și alege „Ajung până la” cu ora programării.",
          "Planifică și întoarcerea: nu știi cât durează la spital, deci nu te baza pe o singură plecare fixă. Verifică ultima cursă pe linia pe care o vei lua.",
          "Dacă faci un schimb, alege o stație cu mai multe linii; vezi ghidul despre nodurile de transfer.",
        ],
        links: [
          { label: "Noduri de transfer", href: "/ghiduri/noduri-de-transfer" },
          { label: "Planificator de călătorii", href: "/planificator" },
        ],
      },
    ],
    "noduri-de-transfer": [
      {
        heading: "De ce o stație are mai multe peroane",
        paragraphs: [
          `Multe stații mari au mai multe puncte de oprire sub același nume, pentru direcții diferite sau linii diferite. În feed, ${multiPlatform.length} nume de stații au mai multe peroane. Cele mai mari: ${biggestStations.map(([name, count]) => `${name} (${count})`).join(", ")}.`,
          "Când faci un schimb, nu presupune că ambele autobuze opresc în același loc. Pagina stației îți arată peroanele și liniile fiecăruia, iar planificatorul include mersul pe jos între ele.",
        ],
        links: [{ label: "Toate stațiile", href: "/statii" }],
      },
    ],
    "cum-citesti-orarul": [
      {
        heading: "Un exemplu concret: linia 4",
        paragraphs:
          line4 && line4Weekday
            ? [
                `Pe sensul ${line4.from} → ${line4.to}, prima plecare în zilele lucrătoare este la ${formatClock(line4Weekday.first)}, iar ultima la ${formatClock(line4Weekday.last)}. În tabel, coloana „Curse” spune câte plecări sunt în ziua respectivă (${line4Weekday.count}).`,
                `Coloanele cu intervale îți spun cât aștepți, de regulă: ${[line4Weekday.bands.morning.headwayMinutes, line4Weekday.bands.midday.headwayMinutes, line4Weekday.bands.evening.headwayMinutes].filter((value) => value !== null).map((value) => minutesText(value as number)).join(", ")} în cele trei benzi. Dacă ți-a scăpat un autobuz, ăsta e timpul mediu până la următorul.`,
              ]
            : ["Pe pagina fiecărei linii vezi un tabel cu prima și ultima plecare și intervalele medii."],
        links: lineLinks(["4"]),
      },
      {
        heading: "Greșeli frecvente",
        list: [
          "Să citești doar sensul care nu e al tău: verifică întotdeauna capătul de unde pleci.",
          "Să te bazezi pe ultima plecare din capăt pentru o stație intermediară: adaugă timpul de parcurs până acolo.",
          "Să uiți că sâmbăta și duminica programul e mai rar: tabelul are rânduri separate pentru fiecare tip de zi.",
        ],
      },
    ],
    "program-de-sarbatori": [
      {
        heading: "Cum te pregătești",
        list: [
          "Cu o zi înainte, deschide pagina liniei tale și compară programul de sâmbătă și duminică cu cel obișnuit.",
          "Dacă vezi „program diferit” în tabelul de mai sus, tratează-l cu atenție: feedul poate avea un orar special, dar verifică-l pe site-ul RATBV.",
          "În planificator, alege data exactă a zilei în care călătorești; rezultatele se calculează pentru acea zi.",
        ],
        links: [{ label: "Planificator de călătorii", href: "/planificator" }],
      },
      {
        heading: "De ce contează",
        paragraphs: [
          "În zilele libere, mulți oameni pleacă din oraș sau se mută în alte locuri, iar programul poate fi mai redus. Un autobuz care vine la 10 minute într-o zi de luni poate veni la 30 de minute într-o duminică. Planifică-ți ora de plecare pe baza programului zilei respective, nu a celui obișnuit.",
        ],
      },
    ],
    "cum-folosesti-planificatorul": [
      {
        heading: "Exemple de căutări",
        list: [
          poianaFromStation.length
            ? `De la ${STATION} la Poiana Brașov: există ${ro(poianaFromStation.length, "linie directă", "linii directe", "linii directe")}, deci planificatorul o va arăta fără schimb.`
            : `De la ${STATION} la Poiana Brașov: în feedul actual nu există linie directă. Planificatorul propune un schimb, de obicei prin centru.`,
          `De la ${STATION} la ${CENTER}: ${toCenter.length ? `există ${ro(toCenter.length, "linie directă", "linii directe", "linii directe")}` : "nu există linie directă"}.`,
          "Dacă ai o oră limită (de exemplu, o programare), alege „Ajung până la” și ora la care trebuie să ajungi.",
        ],
      },
      {
        heading: "Ce faci dacă nu apare nimic",
        list: [
          "Încearcă o altă oră: seara sau noaptea pot exista puține curse.",
          "Alege o stație apropiată, nu doar una exactă: uneori mersul pe jos de 3–4 minute deschide mai multe variante.",
          "Verifică dacă ai ales corect data; în zilele libere programul diferă.",
        ],
      },
    ],
    "schimbari-de-program": [
      {
        heading: "Cum îți verifici linia",
        paragraphs: [
          "Dacă folosești zilnic o linie, deschide-i pagina după fiecare anunț de modificare. Tabelul cu prima și ultima plecare și intervalele se actualizează automat la fiecare reîncărcare a datelor.",
          "Dacă ți se pare că orarul din aplicație nu mai corespunde cu ce vezi în stație, verifică pe site-ul RATBV; feedul este comunitar și poate rămâne în urmă.",
        ],
      },
      {
        heading: "Ce înseamnă fiecare tip de modificare",
        list: [
          "Linii: o linie nouă, eliminată sau redenumită. Verifică dacă obișnuita ta linie mai există și cum se numește acum.",
          "Traseu: stațiile sau drumul liniei s-au schimbat. Poți ajunge la o altă stație decât cea de care erai obișnuit.",
          "Program: orele curselor sau zilele în care circulă s-au modificat. Te interesează prima și ultima plecare.",
          "Planificator și date: algoritmul sau pachetul de date a fost actualizat; variantele propuse pot diferi față de înainte.",
        ],
      },
      {
        heading: "De ce se schimbă orarele",
        paragraphs: [
          "Programul se poate schimba din cauza lucrărilor la drum, a diferențelor dintre sezoane sau a unor decizii ale operatorului. Un traseu deviat sau o stație mutată se vede în aplicație doar după ce feedul este actualizat.",
        ],
      },
    ],
  };

  return guides.map((guide) => {
    const added = extras[guide.slug] ?? [];
    const last = guide.sections[guide.sections.length - 1];
    return { ...guide, sections: [...guide.sections.slice(0, -1), ...added, last] };
  });
}

let cache: Guide[] | null = null;

export function getGuides() {
  if (!cache) cache = build();
  return cache;
}
