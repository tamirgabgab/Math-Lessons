import { latexToSvg } from "../math/latexToSvg";
import { atRelation } from "../math/parts";

/** A line that stands in a group: what comes before its relation sign, which is where the lines meet. */
export interface EvenLine { group: number; left: string; gap: boolean }

/**
 * Equations in lines one after the other are written with their = under each other. A line without a relation sign
 * is the left side of the "= …" under it, and otherwise stands alone. null: a line that isn't only an equation.
 */
export function evenLines(lines: readonly (string | null)[]): (EvenLine | null)[] {
  const split = lines.map((x) => (x ? atRelation(x) : null));
  const out = lines.map((x, i): EvenLine | null => {
    if (!x) return null;
    const at = split[i];
    if (at) return { group: 0, left: at.left, gap: at.gap };
    return split[i + 1]?.left === "" ? { group: 0, left: x, gap: true } : null;
  });
  let group = 0;
  out.forEach((x, i) => {
    if (x) x.group = out[i - 1] ? out[i - 1]!.group : ++group;
  });
  // one line has nothing to stand under
  return out.map((x, i) => (x && (out[i - 1] || out[i + 1]) ? x : null));
}

/** How far the relation sign is from the start of its line. Its own space is 5/18 of the letter size. */
export const startOf = ({ left, gap }: EvenLine, fontSize: number): number => (left ? widthOf(left, fontSize) : 0) + (gap ? (fontSize * 5) / 18 : 0);

function widthOf(latex: string, fontSize: number) {
  try {
    return latexToSvg(latex, { fontSize, color: "#000" }).width;
  } catch {
    return 0; // in the middle of writing
  }
}
