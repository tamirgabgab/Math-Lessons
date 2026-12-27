import { readParts, rowAt, write, type Range } from "../math/parts";
import { partsAt } from "./work";

/** For the tests: the parts of an equation by how they are written. */

export const plain = (s: string) => s.replace(/\\left|\\right|\\ /g, "").replace(/ (?![a-zA-Z])|(?<!\\[a-zA-Z]+) /g, "");
export const at = (latex: string, { path, from, to }: Range) => plain(write(rowAt(readParts(latex), path).slice(from, to)));

/** Every place in the equation, from the outside in. */
export function places(latex: string): number[][] {
  const walk = (row: ReturnType<typeof readParts>, path: number[]): number[][] => row.flatMap((p, i) => [[...path, i], ...p.kids.flatMap((kid, k) => walk(kid, [...path, i, k]))]);
  return walk(readParts(latex), []);
}
/** Every part that a click anywhere in the equation can choose. */
export const all = (latex: string): Range[] => places(latex).flatMap((p) => partsAt(readParts(latex), p));
export function find(latex: string, part: string): Range {
  const range = all(latex).find((x) => at(latex, x) === part);
  if (!range) throw new Error(`${part} isn't a part of ${latex}: ${[...new Set(all(latex).map((x) => at(latex, x)))].join(" | ")}`);
  return range;
}
