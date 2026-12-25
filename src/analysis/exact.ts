import { decimal, nice } from "../draw/nice";
import { closedForm } from "../investigate/numeric";
import { parseExpr, toLatex } from "../investigate/expr";

/** LaTeX of a number, exact when it has a simple form. */
export function exact(v: number): { latex: string; exact: boolean } {
  if (v === Infinity || v === -Infinity) return { latex: `${v < 0 ? "-" : ""}\\infty`, exact: true };
  const n = nice(v);
  if (n.exact) return n;
  const form = closedForm(v);
  if (!form) return n;
  const e = /^ℯ\^\(-(.+)\)$/.exec(form);
  if (e) return { latex: `\\frac{1}{e${e[1] === "1" ? "" : `^{${toLatex(parseExpr(e[1]))}}`}}`, exact: true };
  return { latex: toLatex(parseExpr(form)), exact: true };
}

/** "= 0.25" or "≈ 0.3127": like equalsTo, but short decimals stay decimals. */
export const equalsDecimal = (v: number) => {
  const d = decimal(v);
  return `${d.exact ? "=" : "\\approx "}${d.latex}`;
};

/** "= 1/2" or "≈ 0.3127" */
export const equalsTo = (v: number) => {
  const e = exact(v);
  return `${e.exact ? "=" : "\\approx "}${e.latex}`;
};
