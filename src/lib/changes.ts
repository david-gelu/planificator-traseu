import changesData from "../../data/changes.json";

export type ChangeType = "route" | "traseu" | "program" | "raptor" | "manifest";

export interface DataChange {
  id: string;
  type: ChangeType;
  /** Moment ISO în care modificarea a fost detectată de `scripts/detect-changes.ts`. */
  detectedAt: string;
  title: string;
  details: string[];
  /** `shortName` al liniilor afectate; gol înseamnă întreaga rețea. */
  lines: string[];
}

export const changeTypeLabels: Record<ChangeType, string> = {
  route: "Linii",
  traseu: "Traseu",
  program: "Program",
  raptor: "Planificator",
  manifest: "Date",
};

/** Câte zile o modificare este marcată „Nou” pe pagina de alerte. */
export const RECENT_CHANGE_DAYS = 7;

export function isRecentChange(change: DataChange, now: number) {
  return now - Date.parse(change.detectedAt) <= RECENT_CHANGE_DAYS * 86_400_000;
}

// Calculat la nivel de modul (la build, site static), nu în timpul randării,
// ca să rămână pur. Eticheta „Nou” se actualizează la fiecare deploy.
const buildTime = Date.now();

export const dataChanges: Array<DataChange & { isRecent: boolean }> = (
  changesData as DataChange[]
)
  .filter((change) => !Number.isNaN(Date.parse(change.detectedAt)))
  .sort((a, b) => Date.parse(b.detectedAt) - Date.parse(a.detectedAt))
  .map((change) => ({ ...change, isRecent: isRecentChange(change, buildTime) }));
