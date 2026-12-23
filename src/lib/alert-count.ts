import { alerts } from "@/lib/alerts";
import { dataChanges } from "@/lib/changes";

/**
 * Numărul afișat lângă „Alerte” în meniu: anunțurile manuale active plus
 * modificările de date din ultimele zile (cele marcate „Nou” pe /alerte).
 * Calculat la build (site static), deci se actualizează la fiecare deploy.
 */
export const alertCount =
  alerts.filter((alert) => !alert.draft).length +
  dataChanges.filter((change) => change.isRecent).length;
