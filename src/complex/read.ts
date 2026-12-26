import { NoWay } from "../steps/common";
import { calculate, type Answer } from "./calc";
import { solveComplex } from "./equation";
import { locus } from "./locus";
import { hasZ, lettersOf, readComplex } from "./number";

export type Kind = "calc" | "equation" | "locus";

/** The two sides, or the expression alone. */
function sides(latex: string) {
  const parts = latex.split("=");
  if (parts.length > 2) throw new NoWay("כותבים כאן שוויון אחד");
  // "z = (3+2i)/(1−i)" is a calculation
  const list = parts.map((p) => p.trim());
  return (list.length === 2 && /^[zw](_\{?\w+\}?)?$/.test(list[0]) ? [list[1]] : list).map((p) => readComplex(p));
}
export function solveAs(kind: Kind, latex: string): Answer {
  const [L, R] = sides(latex);
  if (kind === "calc") {
    if (R) throw new NoWay("בחישוב כותבים ביטוי בלי סימן שווה");
    return calculate(L);
  }
  if (!R) throw new NoWay("חסר סימן שווה. כותבים למשל z^2=3+4i");
  return kind === "equation" ? solveComplex(L, R) : locus(L, R);
}

/** What an equation of the board is about, or null when it isn't about complex numbers. */
export function complexKind(latex: string): Kind | null {
  try {
    const [L, R] = sides(latex);
    const letters = [...new Set([L, ...(R ? [R] : [])].flatMap((e) => lettersOf(e)))];
    if (!R) return letters.includes("i") && !hasZ(L) ? "calc" : null;
    if (!letters.includes("z")) return null;
    try {
      solveComplex(L, R);
      return "equation";
    } catch {
      locus(L, R);
      return "locus";
    }
  } catch {
    return null;
  }
}
