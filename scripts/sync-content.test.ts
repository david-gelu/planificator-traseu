import { describe, expect, it } from "vitest";
import { pickPriority, syncNotes, syncStopNotes, todoMarkdown, topHubs, type NotesFile } from "./sync-content";

const routes = [
  { id: "1", shortName: "1", name: "A - B" },
  { id: "2", shortName: "2", name: "C - D" },
];
const trips = [
  { routeId: "1", directionId: 0, stopIds: ["a", "b"] },
  { routeId: "1", directionId: 0, stopIds: ["a", "b"] },
  { routeId: "2", directionId: 0, stopIds: ["c", "d"] },
];
const base = {
  routes,
  trips,
  stopName: (id: string) => id.toUpperCase(),
  stopLineCount: (id: string) => (id === "b" ? 5 : 1),
};
const change = (type: string, lines: string[], id = `c-${type}`) => ({
  id,
  type,
  detectedAt: "2026-12-20T10:00:00.000Z",
  lines,
});

describe("sincronizarea conținutului editorial", () => {
  it("creează notițe goale cu indicii și prioritizează liniile cu cele mai multe curse", () => {
    const { notes, todo } = syncNotes({ ...base, existing: null, state: null, changes: [] });
    expect(Object.keys(notes.notes)).toEqual(["1", "2"]);
    expect(notes.notes["1"].hints).toEqual({ from: "A", to: "B", hubs: ["B", "A"] });
    expect(todo.every((item) => item.kind === "de scris")).toBe(true);
    expect(pickPriority(trips, 1)).toEqual(new Set(["1"]));
  });

  it("nu marchează nimic la prima rulare, chiar dacă există istoric", () => {
    const { notes, state } = syncNotes({
      ...base,
      existing: null,
      state: null,
      changes: [change("traseu", ["1"])],
    });
    expect(notes.notes["1"].needsReview).toBe(false);
    expect(state.processedChangeIds).toEqual(["c-traseu"]);
  });

  it("marchează pentru revizuire notițele scrise când se schimbă traseul sau programul", () => {
    const first = syncNotes({ ...base, existing: null, state: null, changes: [] });
    const written: NotesFile = JSON.parse(JSON.stringify(first.notes));
    written.notes["1"] = { ...written.notes["1"], text: "Text scris de mine.", reviewed: true };

    const next = syncNotes({
      ...base,
      existing: written,
      state: first.state,
      changes: [change("traseu", ["1"]), change("program", ["2"], "c-program")],
    });
    expect(next.notes.notes["1"]).toMatchObject({
      needsReview: true,
      reviewReason: "traseul sau stațiile s-au schimbat",
    });
    // linia 2 nu avea text: nu e „de revizuit”, rămâne „de scris”
    expect(next.notes.notes["2"].needsReview).toBe(false);
    expect(next.todo.find((item) => item.line === "Linia 1")?.kind).toBe("de revizuit");
    expect(todoMarkdown(next.todo, next.notes)).toContain("De revizuit (1)");

    const again = syncNotes({ ...base, existing: next.notes, state: next.state, changes: [change("traseu", ["1"])] });
    expect(again.notes.notes["1"].changedAt).toBe(next.notes.notes["1"].changedAt);
  });

  it("ignoră schimbările globale și marchează liniile eliminate", () => {
    const first = syncNotes({ ...base, existing: null, state: null, changes: [] });
    const next = syncNotes({
      ...base,
      routes: [routes[0]],
      existing: first.notes,
      state: first.state,
      changes: [change("raptor", []), change("manifest", [], "c-m")],
    });
    expect(next.notes.notes["2"].removed).toBe(true);
    expect(next.todo.some((item) => item.line === "Linia 2")).toBe(false);
  });

  it("creează notițe pentru stațiile-nod fără să șteargă textul scris", () => {
    const hubs = topHubs(
      [
        { id: "a", name: "Sanitas" },
        { id: "b", name: "Sanitas" },
        { id: "c", name: "Mică" },
      ],
      { a: ["1", "2"], b: ["2", "3"], c: ["1"] },
      2,
    );
    expect(hubs).toEqual([
      { name: "Sanitas", lines: 3 },
      { name: "Mică", lines: 1 },
    ]);
    const first = syncStopNotes(null, hubs);
    expect(first.todo).toHaveLength(2);
    first.file.notes.Sanitas = { ...first.file.notes.Sanitas, text: "Text meu.", reviewed: true };
    const second = syncStopNotes(first.file, hubs);
    expect(second.file.notes.Sanitas.text).toBe("Text meu.");
    expect(second.todo.map((item) => item.line)).toEqual(["Stația Mică"]);
  });
});
