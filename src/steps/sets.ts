import { tex } from "./common";
import type { Expr } from "../investigate/expr";

/** A number with its exact form. */
export interface Root {
  expr: Expr;
  value: number;
  /** Found only with numbers, so its form is rounded. */
  approx?: boolean;
}

export const sortRoots = (roots: readonly Root[]): Root[] =>
  [...roots].sort((a, b) => a.value - b.value).filter((r, i, all) => i === 0 || Math.abs(r.value - all[i - 1].value) > 1e-9 * (1 + Math.abs(r.value)));

/** A point inside each of the intervals that the roots cut. */
export function between(points: readonly Root[]): number[] {
  if (!points.length) return [0.137];
  const xs = points.map((p) => p.value);
  return [xs[0] - 1.37, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2), xs[xs.length - 1] + 1.37];
}

/** The part of the line where `holds` is true, written with the points where it can change: "x<1 ∨ x≥3". */
export function writeSet(points: readonly Root[], holds: (x: number) => boolean, v: string): string {
  const pieces = between(points).map(holds);
  const at = points.map((p) => holds(p.value));
  if (pieces.every(Boolean)) {
    if (at.every(Boolean)) return `${v}\\in\\mathbb{R}`;
    return points.filter((_, i) => !at[i]).map((p) => `${v}\\ne ${tex(p.expr)}`).join(",\\ ");
  }
  const out: string[] = [];
  let i = 0;
  while (i < pieces.length) {
    if (!pieces[i]) {
      // a point that stands alone
      if (i < points.length && at[i] && !pieces[i + 1]) out.push(`${v}=${tex(points[i].expr)}`);
      i++;
      continue;
    }
    let j = i;
    while (j < points.length && at[j] && pieces[j + 1]) j++;
    const low = i > 0 ? `${tex(points[i - 1].expr)}${at[i - 1] ? "\\le " : "<"}` : "";
    const high = j < points.length ? `${at[j] ? "\\le " : "<"}${tex(points[j].expr)}` : "";
    if (!low) out.push(`${v}${high}`);
    else if (!high) out.push(`${v}${at[i - 1] ? "\\ge " : ">"}${tex(points[i - 1].expr)}`);
    else out.push(`${low}${v}${high}`);
    i = j + 1;
  }
  return out.length ? out.join("\\ \\lor\\ ") : "\\varnothing";
}
