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
import { formatClock, formatDateRo, minutesText } from "./line-stats";
import { getRepresentativeDates } from "./line-summary";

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

  return [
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
}

let cache: Guide[] | null = null;

export function getGuides() {
  if (!cache) cache = build();
  return cache;
}
