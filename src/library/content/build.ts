import type { ItemKind, LibraryItem, TopicId } from "../types";

type Entry = Omit<LibraryItem, "topic" | "builtin">;

const entry =
  (kind: ItemKind) =>
  (id: string, title: string, body: string, keywords = ""): Entry => ({
    id,
    kind,
    title,
    body: body.trim(),
    keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean),
  });

/** formula: LaTeX only. The others are paragraph source: Hebrew with $…$. */
export const formula = entry("formula");
export const definition = entry("definition");
export const theorem = entry("theorem");
export const method = entry("method");
export const pitfall = entry("pitfall");

/** Item ids are "<topic>/<id>", so they only have to be unique inside a topic. Never rename one: students pin them. */
export const topic = (id: TopicId, entries: Entry[]): LibraryItem[] =>
  entries.map((e) => ({ ...e, id: `${id}/${e.id}`, topic: id, builtin: true }));

export const r = String.raw;
