import { readParts, write, type Part, type Row } from "../math/parts";
import { letterName, scriptOf } from "../units/formula";

/** A letter in a formula, and the way to it. */
export interface Spot { name: string; path: string; /** The last part, when the letters of a word stand one by one: MSE. */ to?: string }

const text = (p?: Part) => (p && !p.kids.length ? p.pieces[0] : "");
/** The d of dx and of dv/dt. A distance d stands at the end of its product. */
const isSmall = (row: Row, i: number) => {
  const at = scriptOf(row[i])?.base[0] ?? row[i];
  let next = i + 1;
  while (row[next]?.kind === "space") next++;
  return text(at) === "d" && !scriptOf(row[i])?.index && !!row[next] && letterName(row[next]) !== null && !/^\\(?:cdot|times)$/.test(text(row[next]));
};

/** The letters of a formula that `known` says something about. v_0 is one letter when it's known, and otherwise its v is. */
export function spotsOf(root: Row, known: (name: string) => boolean): Spot[] {
  const out: Spot[] = [];
  const go = (row: Row, path: number[]) => row.forEach((p, i) => {
    const here = [...path, i];
    const letters = row.map((x) => (/^[A-Za-z]$/.test(text(x)) ? text(x) : " ")).join("");
    const run = /^[A-Za-z]{2,}/.exec(letters.slice(i))?.[0] ?? "";
    // inside a word that is already marked
    if (out.some((s) => s.to && s.path.split("-").length === here.length && s.path.split("-").slice(0, -1).join() === path.join() && Number(s.to.split("-").pop()) >= i && Number(s.path.split("-").pop()) < i)) return;
    for (let n = run.length; n > 1; n--) if (known(run.slice(0, n))) { out.push({ name: run.slice(0, n), path: here.join("-"), to: [...path, i + n - 1].join("-") }); return; }
    const inside = (kid: Row, k: number) => go(kid, [...here, k]);
    const name = isSmall(row, i) ? null : letterName(p);
    const s = scriptOf(p);
    if (name === null || !known(name) || (s && !s.index && !s.primed)) return p.kids.forEach(inside);
    out.push({ name, path: here.join("-") });
    // a power is a letter of its own, and an index isn't
    if (s?.power) inside(s.power, p.kids.length - 1);
  });
  go(root, []);
  return out;
}

/** The formula with an id on each letter that has a meaning. `names[k]` is the letter whose id is `prefix` and k. */
export function markLetters(latex: string, known: (name: string) => boolean, prefix = "letter-"): { latex: string; names: string[] } {
  try {
    const root = readParts(latex);
    const spots = spotsOf(root, known);
    const from = new Map(spots.map((s, k) => [s.path, k]));
    const to = new Set(spots.map((s) => s.to ?? s.path));
    const marked = write(root, (tex, _, path) => {
      const k = from.get(path.join("-"));
      return (k === undefined ? tex : `\\cssId{${prefix}${k}}{${tex}`) + (to.has(path.join("-")) ? "}" : "");
    });
    return { latex: marked, names: spots.map((s) => s.name) };
  } catch {
    return { latex, names: [] };
  }
}
