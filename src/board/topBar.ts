import type { ToolId } from "../profiles/profiles";
import { DEFAULTS, loadSetting, saveSetting, type Settings } from "../settings";
import { ACTION_IDS, actionInfo, type ActionId } from "./keys";

/**
 * The buttons of the top bar. The way back, the name of the lesson, the tools, "עוד פעולות" and "הצג" are always there;
 * all the rest is a list that the teacher arranges (setting `topBar`): `main` is in the middle, with names, and `side` at the end, only icons.
 */
export type Zone = "main" | "side";
export const ZONES: Zone[] = ["main", "side"];
export type Bar = Record<Zone, ActionId[]>;
/** More than this don't fit in a small window, even without names. */
export const MOST = 16;

/** Always in the bar, or another way to something that is. */
const FIXED = new Set<ActionId>(["tools", "fullscreen", "equationWord"]);
export const CHOICES: ActionId[] = ACTION_IDS.filter((id) => !FIXED.has(id));

/** A name that is short enough for a button. */
const SHORT: Partial<Record<ActionId, string>> = {
  paragraph: "פסקה", writer: "דף", graph3: "תלת-ממד", graphBeside: "גרף לצד", import: "מ-PDF", openFile: "מקובץ",
  addPage: "עמוד חדש", deletePage: "מחק עמוד", overview: "עמודים", squares: "משבצות", lines: "שורות", dots: "נקודות", plain: "חלק",
  nextLine: "שורה הבאה", prevLine: "שורה קודמת", lineDown: "הורד שורה", lineUp: "העלה שורה", part: "פעולה על חלק", changes: "מה השתנה",
  tidy: "סדר", space: "רווח", letter: "החלף אות", frame: "מסגרת", brace: "סוגר", link: "קישור", style: "עיצוב", repeat: "שוב", zoom: "התקרב",
  select: "בחירה", clearInk: "מחק כתב", student: "לתלמיד", laser: "לייזר", temp: "סימון זמני", wheel: "גלגל כלים", fill: "מילוי שטח", trim: "קיצוץ", angle: "זווית", circle3: "מעגל ב-3", sector: "גזרה", text: "טקסט", present: "לוח נקי", knowledge: "ידע", theme: "כהה/בהיר",
  search: "חיפוש", help: "קיצורים", pdf: "PDF", word: "Word", latex: "LaTeX", copyText: "ל-WhatsApp", copyPicture: "כתמונה", exportPicture: "הורד תמונה", clearPage: "נקה עמוד", template: "תבנית",
  "tool:steps": "בצעדים", "tool:calculator": "מחשבון", "tool:instruments": "מכשירים", "tool:compare": "השוואה", "tool:axes": "צירים",
  "tool:study": "חקירה", "tool:chance": "הסתברות", "tool:analytic": "אנליטית", "tool:graphs": "גרפים מוכנים", "tool:prob": "עץ וטבלה", "tool:forces": "כוחות", "tool:wires": "מעגל",
};
export const shortName = (id: ActionId): string => SHORT[id] ?? actionInfo(id).title;

/** What is kept, without what is gone or written twice. */
export function readBar(stored: Settings["topBar"] = loadSetting("topBar")): Bar {
  const seen = new Set<string>();
  const clean = (list: readonly string[]) => list.filter((id): id is ActionId => CHOICES.includes(id as ActionId) && !seen.has(id) && Boolean(seen.add(id)));
  return { main: clean(stored.main), side: clean(stored.side) };
}
export const saveBar = (bar: Bar) => saveSetting("topBar", bar);

export const zoneOf = (bar: Bar, id: ActionId): Zone | null => ZONES.find((z) => bar[z].includes(id)) ?? null;
export const without = (bar: Bar, id: ActionId): Bar => ({ main: bar.main.filter((x) => x !== id), side: bar.side.filter((x) => x !== id) });
export const sizeOfBar = (bar: Bar) => bar.main.length + bar.side.length;

/** Puts a button at a place of a zone, counted before it's taken out of where it was. */
export function placed(bar: Bar, id: ActionId, zone: Zone, at: number = bar[zone].length): Bar {
  const from = bar[zone].indexOf(id);
  const rest = without(bar, id);
  const to = from >= 0 && from < at ? at - 1 : at;
  return { ...rest, [zone]: [...rest[zone].slice(0, to), id, ...rest[zone].slice(to)] };
}
/** One step forward or back; from the end of one zone it goes on to the other. */
export function nudged(bar: Bar, id: ActionId, by: 1 | -1): Bar {
  const zone = zoneOf(bar, id);
  if (!zone) return bar;
  const at = bar[zone].indexOf(id) + by;
  if (at >= 0 && at < bar[zone].length) return placed(bar, id, zone, by > 0 ? at + 1 : at);
  if (zone === "main" && by > 0) return placed(bar, id, "side", 0);
  if (zone === "side" && by < 0) return placed(bar, id, "main");
  return bar;
}

/** What was in the bar before anything was changed and isn't there now: it moves to "עוד פעולות", so nothing gets lost. */
export const hiddenOf = (bar: Bar): ActionId[] => readBar(DEFAULTS.topBar).main.concat(readBar(DEFAULTS.topBar).side).filter((id) => zoneOf(bar, id) === null);
export const toolOfButton = (id: ActionId): ToolId | null => (id.startsWith("tool:") ? (id.slice(5) as ToolId) : null);
