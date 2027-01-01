import { fixPart } from "../math/fixPart";
import { readParts, type Part, type Range, type Row } from "../math/parts";

/** An equation with letters, with what the sliders of a graph have now in their place. Pure. */

export interface Letter { name: string; value: number }
const bare = (s: string) => s.replace(/[\s{}]/g, "");
const isIndexed = (p: Part) => p.kind === "script" && p.pieces[1] === "_{";
const named = (p: Part): string => bare(isIndexed(p) ? `${p.kids[0].slice(0, 1).map(named).join("")}_${p.kids[1].map(named).join("")}` : p.kids.length ? " ?" : p.pieces[0]);

/** Every place of the letters, from the last to the first, so that a change doesn't move the next one. */
function placesOf(root: Row, letters: readonly Letter[]): { range: Range; value: number }[] {
  const out: { range: Range; value: number }[] = [];
  const go = (row: Row, path: number[]) => row.forEach((p, i) => {
    const found = letters.find((l) => bare(l.name) === named(p));
    if (found) return void out.push({ range: { path, from: i, to: i + 1 }, value: found.value });
    // the a of a₁ is a part of its name
    p.kids.forEach((kid, k) => { if (!(isIndexed(p) && k === 0)) go(kid, [...path, i, k]); });
  });
  go(root, []);
  return out.reverse();
}

/** Which of the sliders are in the equation. */
export function lettersIn(latex: string, sliders: readonly Letter[]): Letter[] {
  try {
    const root = readParts(latex);
    return sliders.filter((s) => placesOf(root, [s]).length > 0);
  } catch {
    return [];
  }
}

/** y=ax²+b with 2 and −3 is y=2x²−3, and the numbers are in the colour. */
export const withValues = (latex: string, letters: readonly Letter[], color: string): string =>
  placesOf(readParts(latex), letters).reduce((now, { range, value }) => fixPart(now, range, `\\textcolor{${color}}{${Number(value.toFixed(3))}}`) ?? now, latex);
