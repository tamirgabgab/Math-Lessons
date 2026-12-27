import { goesOn, readMark, type Mark } from "./sections";

/** Paragraph source → blocks. A tiny Markdown: "# title", "- item", "1. item", "א. item", **bold**, $math$, $$math$$. */

export type Inline = { t: "text"; v: string; bold?: boolean } | { t: "math"; latex: string };
export type Block =
  | { t: "heading"; level: 1 | 2; inlines: Inline[] }
  | { t: "para"; inlines: Inline[] }
  /** `marks`: of every item in an ordered list. */
  | { t: "list"; ordered: boolean; items: Inline[][]; marks?: Mark[] }
  | { t: "display"; latex: string };

/** Text with $…$ and **…**. An unclosed "$" or "**" stays an ordinary character; "\$" is a dollar sign. */
export function parseInlines(source: string): Inline[] {
  const out: Inline[] = [];
  let bold = false;
  let text = "";
  const flush = () => {
    if (text) out.push(bold ? { t: "text", v: text, bold } : { t: "text", v: text });
    text = "";
  };
  for (let i = 0; i < source.length; i++) {
    if (source.startsWith("\\$", i)) {
      text += "$";
      i++;
    } else if (source[i] === "$") {
      const end = closingDollar(source, i + 1);
      const latex = end > 0 ? source.slice(i + 1, end).trim() : "";
      if (!latex) {
        text += "$";
        continue;
      }
      flush();
      out.push({ t: "math", latex });
      i = end;
    } else if (source.startsWith("**", i) && (bold || source.indexOf("**", i + 2) > 0)) {
      flush();
      bold = !bold;
      i++;
    } else {
      text += source[i];
    }
  }
  flush();
  return out;
}

function closingDollar(s: string, from: number): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "$") return i;
  }
  return -1;
}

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
