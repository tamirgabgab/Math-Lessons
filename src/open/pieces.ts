import { parseInlines } from "../para/parse";
import { readMark, written } from "../para/sections";
import type { Mark } from "../para/sections";
import { onlyMath } from "../word/readHtml";

/** What a file of Word or of LaTeX turns into: pages of paragraphs, equations and pictures. Pure. */

export type Piece =
  | { t: "text"; source: string; heading?: true }
  /** `even`: a line that goes on from the equation above it, and meets it at the relation sign. */
  | { t: "math"; latex: string; number?: number; even?: true }
  /** `width` in pixels of the board, `share` as a part of the width of the text. Without them it has its own size. */
  | { t: "picture"; file: string; width?: number; share?: number };
export interface FilePage { name?: string; pieces: Piece[] }
export interface Opened {
  title: string;
  pages: FilePage[];
  /** What isn't in the pages, and how many times. */
  left: Map<string, number>;
}

/** A line of text while it's read: words, some of them bold, and formulas. */
export class Line {
  private runs: { v: string; bold: boolean }[] = [];
  private push(v: string, bold: boolean) {
    const last = this.runs[this.runs.length - 1];
    if (last?.bold === bold) last.v += v;
    else this.runs.push({ v, bold });
  }
  text(v: string, bold = false) {
    this.push(v.replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "").replace(/\s+/g, " ").replace(/\$/g, "\\$"), bold);
  }
  math(latex: string) {
    if (latex.trim()) this.push(`$${latex.trim()}$`, false);
  }
  /** What is already written as the source of a paragraph. */
  written(source: string, bold = false) {
    source.split(/(?<!\\)\$/).forEach((x, i) => (i % 2 ? this.math(x) : this.text(x.replace(/\\\$/g, "$"), bold)));
  }
  /** A new line inside the same paragraph. */
  break() {
    this.push("\n", false);
  }
  source(): string {
    return this.runs
      .map(({ v, bold }) => (bold && v.trim() ? v.replace(/^(\s*)([\s\S]*?)(\s*)$/, "$1**$2**$3") : v))
      .join("")
      .replace(/ *\n */g, "\n")
      .replace(/ {2,}/g, " ")
      .replace(/\$\$/g, "$ $")
      .trim();
  }
}

/** x² that was written with a small raised 2. */
export const small = (text: string, map: Record<string, string>, sign: string) => ([...text].every((c) => map[c] || c === " ") ? [...text].map((c) => map[c] ?? c).join("") : `${sign}(${text})`);

/** The start of a line in a list. `n` is null for a bullet. */
export const markOf = (n: number | null, kind: Mark["kind"] = "number", deep = false) => (n === null ? "- " : written({ kind, n, close: ".", ...(deep ? { deep: true as const } : {}) }));
const BULLET = markOf(null);
const inList = (line: string) => line.startsWith("- ") || readMark(line) !== null;

type Item = Piece & { level?: number };

/** Collects the pieces of a file in their order. */
export class Pieces {
  private items: Item[] = [];
  readonly left = new Map<string, number>();

  leave(what: string) {
    this.left.set(what, (this.left.get(what) ?? 0) + 1);
  }
  /** What is read now. */
  line = new Line();
  end() {
    const source = this.line.source();
    this.line = new Line();
    this.text(source);
  }
  /** The start of an item of a list, until something is written in it. */
  private mark = "";
  /** The next thing is an item of a list, or isn't in a list ("") anymore. */
  begin(mark: string) {
    // the number of an item that has no words of its own
    if (this.mark && this.mark !== BULLET) this.add("");
    this.mark = mark;
  }
  /** What is read by itself, such as a cell, as one text. It doesn't get the number of the item that it's in. */
  capture(read: () => void): string {
    const { line, mark } = this;
    [this.line, this.mark] = [new Line(), ""];
    read();
    const source = this.line.source();
    [this.line, this.mark] = [line, mark];
    return source;
  }
  text(source: string) {
    if (!source) return;
    const alone = this.mark ? null : onlyMath(source);
    if (alone) this.math(alone);
    else this.add(source);
  }
  /** Items one after the other are one paragraph. */
  private add(source: string) {
    const { mark } = this;
    this.mark = "";
    const line = mark + (mark ? source.replace(/\n/g, " ") : source);
    const last = this.items[this.items.length - 1];
    if (mark && last?.t === "text" && !last.heading && inList(last.source.slice(last.source.lastIndexOf("\n") + 1))) last.source += `\n${line}`;
    else this.items.push({ t: "text", source: line });
  }
  heading(source: string, level: number) {
    this.begin("");
    if (source) this.items.push({ t: "text", source: source.replace(/\n/g, " ").replace(/\*\*/g, ""), heading: true, level });
  }
  math(latex: string, more: { number?: number; even?: true } = {}) {
    if (!latex.trim()) return;
    // an exercise that is only an equation stays beside its number
    if (this.mark && !more.number) return this.add(`$${latex.trim()}$`);
    this.begin("");
    this.items.push({ t: "math", latex: latex.trim(), ...more });
  }
  picture(file: string, size: { width?: number; share?: number } = {}) {
    this.begin("");
    this.items.push({ t: "picture", file, ...size });
  }
  /** Rows of cells, each one a source of a paragraph. A table that is too wide for a picture of one goes in as text. */
  table(rows: readonly (readonly string[])[]) {
    const all = rows.filter((r) => r.some(Boolean));
    const columns = Math.max(0, ...all.map((r) => r.length));
    const long = (s: string) => s.replace(/\\[a-zA-Z]+|[{}$*]/g, "").length;
    const wide = Array.from({ length: columns }, (_, i) => Math.max(...all.map((r) => long(r[i] ?? "")))).reduce((a, b) => a + b, 0);
    if (columns < 2 || wide > 70) {
      if (columns > 1) this.leave("טבלאות רחבות, שנכנסו כטקסט");
      for (const r of all) for (const cell of r) this.text(cell);
      return;
    }
    const cell = (source = "") => parseInlines(source.replace(/\n/g, " ")).map((x) => (x.t === "math" ? x.latex : `\\${x.bold ? "textbf" : "text"}{${x.v.replace(/\\/g, "∖").replace(/[{}$%#_&]/g, "\\$&").replace(/\^/g, "\\^{}")}}`)).join("");
    this.math(`\\begin{array}{|${"c|".repeat(columns)}}\\hline ${all.map((r) => Array.from({ length: columns }, (_, i) => cell(r[i])).join("&")).join("\\\\ \\hline ")}\\\\ \\hline\\end{array}`);
  }

  /** `after`: a last change of every text, when the whole file is known. */
  finish(title: string, after: (source: string) => string = (s) => s): Opened {
    this.begin("");
    const levels = this.items.flatMap((x) => (x.level === undefined ? [] : [x.level]));
    // a title that is alone above the others doesn't make the whole file one page
    const main = [...new Set(levels)].sort((a, b) => a - b).find((l) => levels.filter((x) => x === l).length > 1) ?? Math.min(...levels);
    const pages: FilePage[] = [{ pieces: [] }];
    for (const { level, ...item } of this.items) {
      let page = pages[pages.length - 1];
      // the tab at the start says that it's a section inside another
      if (item.t === "text") item.source = after(item.source).replace(/^[ \n]+|\s+$/g, "");
      else if (item.t === "math") item.latex = after(item.latex);
      if (level !== undefined && level <= main) {
        if (page.pieces.some((p) => p.t !== "text" || !p.heading)) pages.push((page = { pieces: [] }));
        page.name = (item as { source: string }).source.replace(/[$\\{}]/g, "").slice(0, 60);
      }
      if (item.t === "text" && level !== undefined) item.source = `${level <= main ? "#" : "##"} ${item.source}`;
      page.pieces.push(item);
    }
    return { title, pages: pages.filter((p) => p.pieces.length), left: this.left };
  }
}

/** Where every page begins, when the pieces are put one under the other. A heading stays with what is under it. */
export function pagesOf(items: readonly { height: number; heading?: boolean }[], most: number): number[] {
  const starts = [0];
  let used = 0;
  items.forEach(({ height }, i) => {
    let from = i;
    while (from > starts[starts.length - 1] && items[from - 1].heading) from--;
    if (used + height > most && from > starts[starts.length - 1]) {
      starts.push(from);
      used = items.slice(from, i).reduce((sum, x) => sum + x.height, 0);
    }
    used += height;
  });
  return starts;
}

export const readText = (data: Uint8Array): string => {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(data);
  } catch {
    return new TextDecoder("windows-1255").decode(data); // Hebrew files from before UTF-8
  }
};
