import { PROFILE_LIST, PROFILES, type ProfileId } from "../profiles/profiles";
import { placeOf } from "../profiles/scope";
import { TOPICS, topicTitle } from "./topics";
import type { LibraryItem } from "./types";

export const KIND_TITLE: Record<LibraryItem["kind"], string> = {
  formula: "נוסחה",
  definition: "הגדרה",
  theorem: "משפט",
  method: "שיטה",
  pitfall: "שים לב",
};

/** Final letters, quotes and Hebrew punctuation don't matter when searching. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => ({ ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" })[c]!)
    .replace(/[״"׳'`]/g, "")
    .replace(/[-־,.:()/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface SearchResult {
  item: LibraryItem;
  /** Name of the profile the item comes from, when it isn't in the current one. */
  from?: string;
}

function score(item: LibraryItem, words: string[]): number {
  const title = normalize(item.title);
  const keywords = item.keywords.map(normalize);
  const place = normalize(`${topicTitle(item.topic)} ${KIND_TITLE[item.kind]}`);
  const body = item.kind === "formula" ? "" : normalize(item.body);
  let total = 0;
  for (const w of words) {
    // Hebrew prefixes (ה, ב, ל...) are common, so "הסינוסים" should also find "סינוסים"
    const bare = w.length > 4 && /^[הבלומכש]/.test(w) ? w.slice(1) : w;
    const has = (s: string) => s.includes(w) || s.includes(bare);
    if (title === w) total += 12;
    else if (title.split(" ").some((t) => t.startsWith(w))) total += 8;
    else if (has(title)) total += 6;
    else if (keywords.some((k) => k.startsWith(w))) total += 5;
    else if (keywords.some(has)) total += 4;
    else if (has(place)) total += 2;
    else if (has(body)) total += 1;
    else return 0; // every word has to appear somewhere
  }
  return total;
}

/** Formulas of the profile by their name, for the "/" menus. One letter would find too many. */
export type FindFormulas = (query: string) => LibraryItem[];
export function formulasOf(items: readonly LibraryItem[], profile: ProfileId): FindFormulas {
  let own: LibraryItem[] | undefined; // the search runs on every letter, so the others are left out once
  return (query) => {
    if (normalize(query).length < 2) return [];
    own ??= items.filter((x) => x.kind === "formula" && placeOf(profile, x));
    return searchLibrary(own, query, profile, 12, false).map((x) => x.item);
  };
}

/** Results from the current profile come first; the rest say which profile they are from. A closed profile gives only its own, unless `all`. */
export function searchLibrary(items: readonly LibraryItem[], query: string, profile: ProfileId, limit = 40, all = !PROFILES[profile].closed): SearchResult[] {
  const words = normalize(query).split(" ").filter(Boolean);
  if (!words.length) return [];
  return items
    .map((item, i) => {
      const mine = placeOf(profile, item) !== undefined;
      const hidden = !mine && (!all || TOPICS[item.topic]?.within !== undefined);
      const from = mine ? undefined : PROFILE_LIST.find((p) => placeOf(p.id, item))?.title;
      return { item, from, mine, i, s: hidden ? 0 : score(item, words) };
    })
    .filter((x) => x.s > 0)
    .sort((a, b) => Number(b.mine) - Number(a.mine) || b.s - a.s || a.i - b.i)
    .slice(0, limit)
    .map(({ item, from }) => ({ item, from }));
}
