import notesData from "../../data/line-notes.json";

interface StoredNote {
  text: string;
  reviewed: boolean;
  needsReview: boolean;
}

const notes = (notesData as { notes: Record<string, StoredNote> }).notes;

/**
 * Textul editorial al unei linii, scris manual în `data/line-notes.json`.
 * Se afișează doar după ce l-ai marcat `reviewed: true`; dacă s-a schimbat
 * traseul sau programul (`needsReview`), rămâne ascuns până îl reconfirmi.
 */
export function getPublishedLineNote(routeId: string): string | null {
  const note = notes[routeId];
  if (!note || !note.reviewed || note.needsReview) return null;
  const text = note.text.trim();
  return text ? text : null;
}
