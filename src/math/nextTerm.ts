import { readParts, withoutColors, write, type Part } from "./parts";

/** What comes next in an equation that is written after the line above it, term by term. Pure. */

interface Term {
  /** With its sign, or with the relation before it: +3, =7. */
  latex: string;
  /** It opens another side. */
  opens: boolean;
}

function termsIn(latex: string): Term[] {
  const out: Part[][] = [];
  const opens = (p: Part) => p.kind === "relation" || p.kind === "comma";
  for (const p of readParts(withoutColors(latex))) {
    const last = out.at(-1);
    // the minus of = −7 belongs to the 7
    if (!last || opens(p) || (p.kind === "sign" && last.some((x) => x.kind !== "space" && x.kind !== "sign" && !opens(x)))) out.push([p]);
    else last.push(p);
  }
  return out.map((parts) => ({ latex: write(parts).trim(), opens: opens(parts[0]) }));
}
const bare = (s: string) => s.replace(/\\left|\\right|\\[,:; ]/g, "").replace(/(?<!\\[a-zA-Z]+)\s+|\s+(?![a-zA-Z])/g, "").replace(/^\+/, "");

/** The rest of a term whose beginning was typed: "3" after "+", "^{2}" after "x". */
function restOf(term: string, typed: string): string | null {
  for (const [whole, start] of [[term, typed], [bare(term), bare(typed)]]) {
    const rest = whole.slice(start.length);
    if (start && whole.startsWith(start) && !(/\\[a-zA-Z]+$/.test(start) && /^[a-zA-Z]/.test(rest))) return rest.trim() || null;
  }
  return null;
}

/** null: there is nothing to offer. */
export function nextTerm(above: string, typed: string): string | null {
  if (above.includes("\\begin") || typed.includes("\\begin")) return null;
  let old: Term[], now: Term[];
  try {
    [old, now] = [termsIn(above), termsIn(typed)];
  } catch {
    return null; // not finished yet
  }
  const last = now.pop();
  if (!last) return old[0]?.latex ?? null;
  let at = 0;
  const side = (from: number) => { const i = old.findIndex((x, k) => k >= from && x.opens); return i < 0 ? old.length : i; };
  const find = (t: Term, fits: (x: Term) => boolean) => old.findIndex((x, i) => i >= at && x.opens === t.opens && i < (t.opens ? old.length : side(at)) && fits(x));
  /** The place after this term. One that isn't in the old line stands instead of the next one, but never of another side. */
  const after = (t: Term) => {
    const same = find(t, (x) => bare(x.latex) === bare(t.latex));
    return same >= 0 ? same + 1 : t.opens ? side(at) + 1 : Math.min(at + 1, side(at));
  };
  for (const t of now) at = after(t);
  if (find(last, (x) => bare(x.latex) === bare(last.latex)) < 0) {
    const begun = find(last, (x) => restOf(x.latex, last.latex) !== null);
    if (begun >= 0) return restOf(old[begun].latex, last.latex);
    if (/^(?:[+-]|\\pm|\\mp)$/.test(last.latex)) return null;
  }
  return old[after(last)]?.latex ?? null;
}
