import { readMark } from "./sections";

/** Text that was typed while the keyboard was in the other language: "akuo" is "שלום". Pure. */

export const FLIP_TITLE = "מה שנכתב כשהמקלדת הייתה בשפה הלא נכונה: akuo הופך ל\u05BEשלום, ולהפך. לחיצה נוספת מחזירה (Alt+9)";
/** Alt+9, by the place of the key. */
export const isFlipKey = (e: { code: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean; shiftKey: boolean }) => e.code === "Digit9" && e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

const HEBREW = "/'קראטוןםפ][שדגכעיחלךף,זסבהנמצתץ.;)(}{><";
const ENGLISH = "qwertyuiop[]asdfghjkl;'zxcvbnm,./`(){}<>";
const TO_HEBREW = new Map([...ENGLISH].map((c, i) => [c, HEBREW[i]]));
const TO_ENGLISH = new Map([...HEBREW].map((c, i) => [c, ENGLISH[i]]));

export const toHebrew = (s: string) => [...s].map((c) => TO_HEBREW.get(c.toLowerCase()) ?? c).join("");
export const toEnglish = (s: string) => [...s].map((c) => TO_ENGLISH.get(c) ?? c).join("");

const isHebrew = (s: string) => /[א-ת]/.test(s);
const isEnglish = (s: string) => /[A-Za-z]/.test(s);
/** A final letter in the middle, as in "דןמ" (sin), is never a word. */
const broken = (word: string) => /[ךםןףץ][א-ת]/.test(word);
const possible = (word: string) => !broken(word) && word.replace(/[^א-ת]/g, "").length > 1;

/** Only the words in the wrong language: the full stop of the others stays a full stop. */
const words = (s: string, convert: (s: string) => string) => s.replace(/\S+/g, (w) => ((convert === toHebrew ? isEnglish : isHebrew)(w) ? convert(w) : w));

/** One change of a text. The length stays the same. */
export interface Flip { from: number; to: number; text: string; before: string }
const flip = (value: string, from: number, to: number, convert: (s: string) => string): Flip => ({ from, to, before: value.slice(from, to), text: words(value.slice(from, to), convert) });

/** What is selected, in the language that most of its letters aren't in. */
export function flipWay(text: string): ((s: string) => string) | null {
  const [he, en] = [text.match(/[א-ת]/g)?.length ?? 0, text.match(/[A-Za-z]/g)?.length ?? 0];
  return he + en === 0 ? null : he > en ? toEnglish : toHebrew;
}

/**
 * The words just before the caret that were typed in one go: back to a word in the other language, to a word
 * that makes no sense after the change, or to the start of the line. `text` is the line up to the caret, or what comes
 * after its last formula.
 */
export function flipLast(text: string): Flip | null {
  const start = readMark(text)?.length ?? 0;
  const list = [...text.slice(start).matchAll(/\S+/g)].map((m) => ({ v: m[0], at: m.index + start }));
  const i = list.map(({ v }) => isHebrew(v) || isEnglish(v)).lastIndexOf(true);
  if (i < 0) return null;
  const { v: word, at } = list[i];
  const english = isEnglish(word.replace(/[^א-תA-Za-z]/g, "").slice(-1));
  const other = english ? isHebrew : isEnglish;
  if (other(word)) {
    // a prefix in the right language stays: ה or ו-
    const own = [...word].map(other).lastIndexOf(true) + 1;
    return flip(text, at + own, text.length, english ? toHebrew : toEnglish);
  }
  let first = i;
  for (let k = i - 1; k >= 0 && !other(list[k].v); k--) {
    const { v } = list[k];
    if (!isHebrew(v) && !isEnglish(v)) continue;
    if (english ? possible(toHebrew(v)) : broken(v)) first = k;
    // Hebrew before it is probably right, unless it has words that can't be
    else if (english) break;
  }
  return flip(text, list[first].at, text.length, english ? toHebrew : toEnglish);
}

/** The change in a text with $formulas$, which stay as they are. `last`: the same key again puts back what it changed. */
export function flipIn(value: string, from: number, to: number, formulas: readonly { from: number; to: number }[], last: Flip | null): Flip | null {
  if (last && value.slice(last.from, last.to) === last.text && to === last.to && (from === to || from === last.from)) return { from: last.from, to: last.to, text: last.before, before: last.text };
  if (from === to) {
    if (formulas.some((f) => f.from <= from && from <= f.to)) return null;
    const start = Math.max(value.lastIndexOf("\n", from - 1) + 1, ...formulas.filter((f) => f.to < from).map((f) => (/^\$\$/.test(value.slice(f.to)) ? f.to + 2 : f.to + 1)));
    const found = flipLast(value.slice(start, from));
    return found && { ...found, from: found.from + start, to: found.to + start };
  }
  const inside = (i: number) => formulas.some((f) => f.from - 1 <= i && i <= f.to);
  const text = [...value.slice(from, to)].map((c, i) => (inside(from + i) ? " " : c)).join("");
  const way = flipWay(text);
  if (!way) return null;
  const changed = words(text, way);
  return { from, to, before: value.slice(from, to), text: [...value.slice(from, to)].map((c, i) => (inside(from + i) ? c : changed[i])).join("") };
}
