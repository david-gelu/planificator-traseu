import notesData from "../../data/stop-notes.json";

const notes = (notesData as { notes: Record<string, { text: string; reviewed: boolean }> }).notes;

/** Textul editorial al unei stații-nod (după nume); apare doar cu `reviewed: true`. */
export function getPublishedStopNote(stopName: string): string | null {
  const note = notes[stopName];
  if (!note || !note.reviewed) return null;
  const text = note.text.trim();
  return text ? text : null;
}
