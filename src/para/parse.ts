import { goesOn, readMark, type Mark } from "./sections";

/** Paragraph source → blocks. A tiny Markdown: "# title", "- item", "1. item", "א. item", **bold**, $math$, $$math$$, and the marker: ==given==, ??asked??, !!important!!. */

/** `tint`: which of the three markers it has. */
export type Inline = { t: "text"; v: string; bold?: boolean; tint?: number } | { t: "math"; latex: string; tint?: number };
/** What is written around marked words, by the place of the marker in the settings (`tintNames`, `tintColors`). */
export const TINTS = ["==", "??", "!!"];
/** Their names in the LaTeX file. */
export const TINT_TEX = ["markerA", "markerB", "markerC"];
export type Block =
  | { t: "heading"; level: 1 | 2; inlines: Inline[] }
  | { t: "para"; inlines: Inline[] }
  /** `marks`: of every item in an ordered list. */
  | { t: "list"; ordered: boolean; items: Inline[][]; marks?: Mark[] }
  | { t: "display"; latex: string };

/** A sign ("bold", "tint") isn't drawn, and only changes what comes after it. */
export interface Piece { t: "text" | "math" | "bold" | "tint"; from: number; to: number; v: string; bold: boolean; tint?: number }

/** Text with $…$, **…** and markers, piece by piece. An unclosed sign stays ordinary text; "\$" is a dollar sign. */
export function piecesOf(source: string): Piece[] {
  const out: Piece[] = [];
  let bold = false;
  let tint: number | undefined;
  const push = (t: Piece["t"], from: number, to: number, v: string) => void out.push({ t, from, to, v, bold, ...(tint === undefined ? {} : { tint }) });
  for (let i = 0; i < source.length; ) {
    const end = source[i] === "$" ? closingDollar(source, i + 1) : -1;
    const latex = source.slice(i + 1, end).trim();
    const sign = TINTS.findIndex((x) => source.startsWith(x, i));
    if (source.startsWith("\\$", i)) push("text", i, (i += 2), "$");
    else if (end > 0 && latex) push("math", i, (i = end + 1), latex);
    else if (source.startsWith("**", i) && (bold || source.indexOf("**", i + 2) > 0)) {
      push("bold", i, (i += 2), "");
      bold = !bold;
    } else if (sign >= 0 && (tint === undefined ? opens(source, i) && closes(source, i + 2, sign) : tint === sign && isEnd(source, i, sign))) {
      tint = tint === undefined ? sign : undefined;
      push("tint", i, (i += 2), "");
    } else push("text", i, ++i, source[i - 1]);
  }
  return out;
}

/** "a == b", a==b, 5!! and "מה???" are what they are: a marker holds on to its words, and the question mark of the words is inside it. */
const opens = (s: string, i: number) => /\S/.test(s[i + 2] ?? " ") && (s[i] === "=" || s[i + 2] !== s[i]) && s[i - 1] !== s[i] && !/[\w)\]]/.test(s[i - 1] ?? "");
const isEnd = (s: string, i: number, tint: number) => /\S/.test(s[i - 1]) && s[i + 2] !== TINTS[tint][0];
function closes(s: string, from: number, tint: number): boolean {
  for (let i = from; i < s.length; i++) {
    if (s.startsWith("\\$", i)) i++;
    else if (s[i] === "$") i = Math.max(i, closingDollar(s, i + 1));
    else if (i > from && s.startsWith(TINTS[tint], i) && isEnd(s, i, tint)) return true;
  }
  return false;
}

export function parseInlines(source: string): Inline[] {
  const out: Inline[] = [];
  let open = false;
  for (const { t, v, bold, tint } of piecesOf(source)) {
    const look = tint === undefined ? {} : { tint };
    const last = out[out.length - 1];
    if (t === "math") out.push({ t, latex: v, ...look });
    else if (t === "text" && open && last.t === "text") last.v += v;
    else if (t === "text") out.push({ t, v, ...(bold ? { bold } : {}), ...look });
    open = t === "text";
  }
  return out;
}

function closingDollar(s: string, from: number): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "$") return i;
  }
  return -1;
}

/** Where the text of a line begins, after a title sign or the mark of a section. */
export const startOfText = (line: string) => /^\s*(?:#{1,2}|[-*•])\s+(?=\S)/.exec(line)?.[0].length ?? readMark(line)?.length ?? 0;

type List = Extract<Block, { t: "list" }>;
/** Puts the items in the list before them, when they go on from it. */
export function addTo(last: Block | undefined, next: List): boolean {
  if (last?.t !== "list" || last.ordered !== next.ordered || (next.marks && !goesOn(last.marks!, next.marks[0]))) return false;
  last.items.push(...next.items);
  last.marks?.push(...next.marks!);
  return true;
}
/** Only 1. 2. 3. (or 1. 1. 1.): the browser and Word write the numbers. Everything else is written as it was typed. */
export const isPlainList = ({ marks }: List) => !marks || [(i: number) => i + 1, () => 1].some((n) => marks.every((m, i) => m.kind === "number" && !m.deep && m.close === "." && m.n === n(i)));

export function parseParagraph(source: string): Block[] {
  const blocks: Block[] = [];
  // display formulas may span lines, so they are cut out first
  const parts = source.replace(/\r\n/g, "\n").split(/(?<!\\)\$\$/);
  parts.forEach((part, i) => {
    if (i % 2 === 1 && i < parts.length - 1) {
      if (part.trim()) blocks.push({ t: "display", latex: part.trim() });
    } else {
      parseText(i % 2 === 1 ? `$$${part}` : part, blocks);
    }
  });
  return blocks;
}

function parseText(text: string, blocks: Block[]) {
  let lines: string[] = [];
  const flush = () => {
    if (lines.length) blocks.push({ t: "para", inlines: parseInlines(lines.join("\n")) });
    lines = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const heading = /^(#{1,2})\s+(.+)$/.exec(line);
    const dash = /^[-*•]\s+(.+)$/.exec(line);
    const own = dash ? null : readMark(raw);
    const text = dash?.[1] ?? (own ? raw.slice(own.length).trim() : null);
    if (!line) flush();
    else if (heading) {
      flush();
      blocks.push({ t: "heading", level: heading[1].length as 1 | 2, inlines: parseInlines(heading[2]) });
    } else if (text !== null) {
      flush();
      const list: List = { t: "list", ordered: !dash, items: [parseInlines(text)], ...(own ? { marks: [own.mark] } : {}) };
      const last = blocks[blocks.length - 1];
      if (!addTo(last, list)) blocks.push(list);
    } else lines.push(line);
  }
  flush();
}

/** Where every formula is in the source: what is between its dollar signs. In a page of lines a formula doesn't go on to the next line. */
export function formulaSpans(source: string, lines = false): { from: number; to: number }[] {
  const out: { from: number; to: number }[] = [];
  for (let i = 0; i < source.length; i++) {
    if (source[i] === "\\") i++;
    else if (source[i] === "$") {
      const mark = source[i + 1] === "$" ? 2 : 1;
      let end = mark === 1 ? closingDollar(source, i + 1) : source.indexOf("$$", i + 2);
      const line = source.indexOf("\n", i);
      if (lines && line >= 0 && end > line) end = -1;
      if (end < 0) {
        i += mark - 1;
        continue;
      }
      if (source.slice(i + mark, end).trim()) out.push({ from: i + mark, to: end });
      i = end + mark - 1;
    }
  }
  return out;
}

/** Every formula in the paragraph (used to validate it before rendering). */
export function mathFragments(blocks: readonly Block[]): string[] {
  const of = (inlines: Inline[]) => inlines.flatMap((x) => (x.t === "math" ? [x.latex] : []));
  return blocks.flatMap((b) => (b.t === "display" ? [b.latex] : b.t === "list" ? b.items.flatMap(of) : of(b.inlines)));
}
