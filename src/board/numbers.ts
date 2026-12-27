/** Numbers of equations, and where (1) is written about them. Pure: works on the stored elements of the pages. */

interface Stored { id: string; isDeleted?: boolean; type?: string; customData?: Record<string, unknown> }
export interface Numbered { id: string; page: number; latex: string }

/** The numbered equations of the lesson. When a number is there twice (a page was copied), the first one on the current page is meant. */
export function numberedIn(pages: readonly { elements: readonly unknown[] }[], current = 0): Map<number, Numbered> {
  const out = new Map<number, Numbered>();
  const order = pages.map((_, i) => i).sort((a, b) => Number(b === current) - Number(a === current) || a - b);
  for (const page of order) {
    for (const el of pages[page].elements as readonly Stored[]) {
      const data = el.customData;
      if (el.isDeleted || data?.kind !== "math" || typeof data.number !== "number" || out.has(data.number)) continue;
      out.set(data.number, { id: el.id, page, latex: String(data.latex) });
    }
  }
  return new Map([...out].sort(([a], [b]) => a - b));
}
/** A number stays with its equation, so the next one is after the greatest and never one that was taken away in the middle. */
export const nextNumber = (numbers: Iterable<number>): number => Math.max(0, ...numbers) + 1;

/** Every (1) in a text. */
export const mentions = (text: string): { n: number; from: number; to: number }[] => [...text.matchAll(/\((\d{1,2})\)/g)].map((m) => ({ n: Number(m[1]), from: m.index, to: m.index + m[0].length }));

/** What is written around an equation on the board: (1) before it, how it came out, and the operation after a bar. */
export function dressed(latex: string, { number, from, mark }: { number?: number; from?: string; mark?: string }): { full: string; tail: string } {
  const plain = (s: string) => s.replace(/(?<!\\):/g, "{:}");
  const tail = `${latex}${mark ? String.raw`\quad\Big|\ {${plain(mark)}}` : ""}`;
  const lead = `${number ? String.raw`(${number})\quad ` : ""}${from ? String.raw`\textcolor{#868e96}{${plain(from)}{:}}\quad ` : ""}`;
  return { full: lead + tail, tail };
}
/** The number that `dressed` wrote, and the equation without it. */
export function numbered(full: string): { n?: string; body: string } {
  const [lead, n] = /^\((\d+)\)\\quad /.exec(full) ?? [""];
  return { n, body: full.slice(lead.length) };
}
