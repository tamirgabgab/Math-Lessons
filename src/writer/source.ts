import { parseParagraph, type Block } from "../para/parse";

/** A piece of a line. The page is kept in the language of the paragraphs ($…$, and $$…$$ for a line that is only an equation). */
export type Run = { t: "text"; v: string } | { t: "math"; latex: string };
export type Align = "center" | "left" | "right";
/** What a paragraph that was written on the writing page remembers. */
export interface PageLook {
  align: Align;
  /** false: equations in lines one after the other don't meet at their relation sign. */
  even?: boolean;
}

export function runsOf(line: string): Run[] {
  const only = /^\s*\$\$(.+)\$\$\s*$/.exec(line);
  if (only) return [{ t: "math", latex: only[1].trim() }];
  const runs: Run[] = [];
  let text = "";
  for (let i = 0; i < line.length; i++) {
    if (line.startsWith("\\$", i)) {
      text += "$";
      i++;
      continue;
    }
    const end = line[i] === "$" ? closing(line, i + 1) : -1;
    const latex = end > 0 ? line.slice(i + 1, end).trim() : "";
    if (!latex) {
      text += line[i];
      continue;
    }
    if (text) runs.push({ t: "text", v: text });
    text = "";
    runs.push({ t: "math", latex });
    i = end;
  }
  if (text) runs.push({ t: "text", v: text });
  return runs;
}

function closing(s: string, from: number): number {
  for (let i = from; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "$") return i;
  }
  return -1;
}

export function lineOf(runs: readonly Run[]): string {
  const real = runs.filter((x) => (x.t === "math" ? x.latex.trim() : x.v));
  const math = real.filter((x) => x.t === "math");
  if (math.length === 1 && real.every((x) => x.t === "math" || !x.v.trim())) return `$$${(math[0] as { latex: string }).latex.trim()}$$`;
  // "$$" would open a separate formula, so two equations side by side get a space
  return real.map((x) => (x.t === "math" ? `$${x.latex.trim()}$` : x.v.replace(/\$/g, "\\$"))).join("").replace(/(?<!\\)\$\$/g, "$ $");
}

/** Hebrew or English, by the first letter of the text. A line without letters goes with Hebrew. */
export function directionOf(runs: readonly Run[]): "rtl" | "ltr" {
  for (const x of runs) {
    const letter = x.t === "text" ? /[א-תA-Za-z]/.exec(x.v)?.[0] : undefined;
    if (letter) return /[א-ת]/.test(letter) ? "rtl" : "ltr";
  }
  return "rtl";
}

/** On the board every line stays a line, and an empty line stays empty. */
export type PageBlock = Block & { dir?: "ltr" };
export function parsePage(source: string): PageBlock[] {
  const out: PageBlock[] = [];
  for (const line of source.split("\n")) {
    const blocks: PageBlock[] = line.trim() ? parseParagraph(line) : [{ t: "para", inlines: [{ t: "text", v: "\u00a0" }] }];
    if (directionOf(runsOf(line)) === "ltr") for (const b of blocks) if (b.t !== "display") b.dir = "ltr";
    const [first] = blocks;
    const last = out[out.length - 1];
    if (first?.t === "list" && last?.t === "list" && last.ordered === first.ordered && last.dir === first.dir) last.items.push(...first.items);
    else out.push(...blocks);
  }
  return out;
}
