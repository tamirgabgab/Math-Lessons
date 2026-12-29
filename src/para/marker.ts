import { formulaSpans, piecesOf, startOfText, TINTS, type Piece } from "./parse";

/** The marker on words of a paragraph: finds the words in the source, and puts the signs around them. Pure. */

export interface Span { from: number; to: number }

/**
 * The parts of the source that are read as one text, as `parseParagraph` and `parsePage` do: without the formulas
 * that stand alone, and without what opens a title or a section. `page`: every line is by itself.
 */
export function textsOf(source: string, page = false): Span[] {
  const out: Span[] = [];
  const alone = formulaSpans(source, page).filter((x) => source.startsWith("$$", x.from - 2)).map((x) => ({ from: x.from - 2, to: x.to + 2 }));
  let at = 0;
  let open = false; // the line goes on from the one before it
  for (const line of source.split("\n")) {
    const [from, to] = [at, at + line.length];
    at = to + 1;
    // what is left of the line around the formulas
    let start = from;
    for (const x of [...alone.filter((x) => x.to > from && x.from < to), { from: to, to }]) {
      const text = source.slice(start, Math.max(start, x.from));
      const skip = startOfText(text);
      if (!text.trim()) open = false;
      else if (open && !skip) out[out.length - 1].to = start + text.length;
      else out.push({ from: start + skip, to: start + text.length });
      open = Boolean(text.trim()) && !skip && !page && x.from === to;
      start = x.to;
    }
  }
  return out;
}

const piecesIn = (source: string, { from, to }: Span): Piece[] => piecesOf(source.slice(from, to)).map((x) => ({ ...x, from: x.from + from, to: x.to + from }));
const isWord = (x: Piece) => x.t === "math" || (x.t === "text" && /\S/.test(x.v));

/** Every word, with the formula that is joined to it. Commas and brackets around it stay outside. */
export function wordsOf(source: string, page = false): Span[] {
  return textsOf(source, page).flatMap((text) => {
    const words: Piece[][] = [];
    let last: Piece | null = null;
    for (const x of piecesIn(source, text)) {
      if (isWord(x)) {
        if (last && isWord(last)) words[words.length - 1].push(x);
        else words.push([x]);
      }
      last = x;
    }
    return words.map((all) => {
      const inside = (x: Piece, around: RegExp) => x.t === "math" || !around.test(x.v);
      const first = all.findIndex((x) => inside(x, /[([{"“„]/));
      const end = all.map((x) => inside(x, /[.,:;?!)\]}"”]/)).lastIndexOf(true);
      const [a, b] = first < 0 || end < first ? [0, all.length - 1] : [first, end];
      return { from: all[a].from, to: all[b].to };
    });
  });
}

/**
 * The source with a marker on what is between `from` and `to`, or without any (null). When everything there already has this
 * marker, it's taken off. `at`: the place of `to` in the new source.
 */
export function tinted(source: string, page: boolean, from: number, to: number, tint: number | null): { value: string; at: number } | null {
  // a marker doesn't open in the middle of an English word or a number
  while (/[\w)\]]/.test(source[from - 1] ?? "") && /\S/.test(source[from] ?? " ")) from--;
  const inside = (x: Piece) => x.from < to && x.to > from;
  const texts = textsOf(source, page).map((text) => ({ text, pieces: piecesIn(source, text) }));
  const chosen = texts.flatMap(({ pieces }) => pieces.filter((x) => isWord(x) && inside(x)));
  if (!chosen.length) return null;
  const next = tint !== null && chosen.every((x) => x.tint === tint) ? null : tint;
  let [value, at, done] = ["", -1, 0];
  const add = (s: string) => (value += s);
  for (const { text, pieces } of texts) {
    if (text.to <= from || text.from >= to) continue;
    const own = pieces.filter((x) => x.t !== "tint");
    const tints = own.map((x) => (!isWord(x) ? undefined : inside(x) ? next : (x.tint ?? null)));
    // a space, or the sign of bold text, goes with the words when both of its sides have the same marker
    own.forEach((_, i) => {
      if (tints[i] !== undefined) return;
      const after = tints.slice(i).find((x) => x !== undefined);
      tints[i] = after !== undefined && tints[i - 1] === after ? after : null;
    });
    add(source.slice(done, text.from));
    let open: number | null = null;
    own.forEach((x, i) => {
      const mine = tints[i] ?? null;
      if (mine !== open) add((open === null ? "" : TINTS[open]) + (mine === null ? "" : TINTS[mine]));
      open = mine;
      if (at < 0 && x.from >= to) at = value.length;
      add(source.slice(x.from, x.to));
    });
    if (open !== null) add(TINTS[open]);
    done = text.to;
    if (at < 0 && to <= done) at = value.length;
  }
  add(source.slice(done));
  return { value, at: at < 0 ? value.length - source.length + to : at };
}

/** The same from an editor: on what is selected, or on the word that the caret is in. A second time, the whole marker goes. */
export function tintedAt(source: string, page: boolean, from: number, to: number, tint: number): ReturnType<typeof tinted> {
  if (from !== to) return tinted(source, page, from, to, tint);
  let marked: Span | undefined; // what has this marker, with its signs
  for (const text of textsOf(source, page))
    for (const x of piecesIn(source, text)) {
      if (x.tint !== tint) continue;
      if (marked?.to === x.from) marked.to = x.to;
      else if (!marked || marked.to + 2 < from) marked = { from: x.from, to: x.to };
    }
  const found = marked && marked.from <= from && marked.to + 2 >= from ? marked : wordsOf(source, page).find((w) => w.from <= from && w.to >= from);
  return found ? tinted(source, page, found.from, found.to, tint) : null;
}
