import { quadOf, curveOf, type Curve, type Quad } from "../analytic/curve";
import { hasVariable } from "../analysis/poly";
import { bin, evaluate, isConstant, type Expr } from "../investigate/expr";
import { tex } from "../multi/common";
import { readIn } from "../stats/read";
import { NoWay } from "../steps/common";
import { conditions } from "../steps/equation";

/** One inequality in x and y. `value` is positive inside, zero on the boundary and NaN where it isn't defined. */
export interface Constraint {
  L: Expr;
  R: Expr;
  rel: "<" | ">" | "\\le " | "\\ge ";
  strict: boolean;
  latex: string;
  /** The boundary: an equation in x and y, and the same as an expression that is zero on it. */
  edge: string;
  g: Expr;
  value: (x: number, y: number) => number;
  quad: Quad | null;
  curve: Curve | null;
  /** y = h(x), when y stands alone on one side. */
  h: Expr | null;
  /** It wasn't typed: a root or a logarithm needs it. */
  hidden?: boolean;
}

/** Typed text or LaTeX, as LaTeX. */
const asLatex = (s: string) => s.replace(/√\(([^()]*)\)/g, "\\sqrt{$1}").replace(/√(\w+)/g, "\\sqrt{$1}").replace(/π/g, "\\pi ").replace(/²/g, "^2").replace(/³/g, "^3").replace(/·/g, "\\cdot ").replace(/−/g, "-")
  .replace(/(?<![\\a-z])(sin|cos|tan|ln|sqrt)(?![a-z])/g, "\\$1 ").replace(/\\sqrt \(([^()]*)\)/g, "\\sqrt{$1}");
const signs = (s: string) => s.replace(/\\(?:left|right)\b/g, "").replace(/\\leqslant|\\leq|\\le(?![a-z])|<=|=</g, "≤").replace(/\\geqslant|\\geq|\\ge(?![a-z])|>=/g, "≥").replace(/\\lt(?![a-z])/g, "<").replace(/\\gt(?![a-z])/g, ">").replace(/\\[,;: ]|\\q?quad/g, " ").trim();
const REL = { "<": "<", ">": ">", "≤": "\\le ", "≥": "\\ge " } as const;

export function relate(L: Expr, rel: Constraint["rel"], R: Expr): Constraint {
  const less = rel === "<" || rel === "\\le ";
  const g = bin("-", L, R);
  const value = (x: number, y: number) => { const [l, r] = [evaluate(L, { x, y }), evaluate(R, { x, y })]; return less ? r - l : l - r; };
  const quad = quadOf(g);
  let curve: Curve | null = null;
  try { curve = quad && curveOf(quad); } catch { /* two lines: only their points are needed */ }
  if (curve?.kind === "hyperbola") curve = null; // here too
  const alone = (a: Expr, b: Expr) => (a.t === "var" && a.name === "y" && isConstant(b, "y") ? b : null);
  const h = alone(L, R) ?? alone(R, L);
  return { L, R, rel, strict: rel === "<" || rel === ">", latex: `${tex(L)}${rel}${tex(R)}`, edge: hasVariable(L) ? `${tex(L)}=${tex(R)}` : `${tex(R)}=${tex(L)}`, g, value, quad, curve, h };
}

/** The inequalities, one or more in every row: "x+2y≤4", "0≤x≤3", "y≥x², x≥0". */
export function readRegion(rows: readonly string[]): Constraint[] {
  const out: Constraint[] = [];
  for (const row of rows.flatMap((r) => signs(r).split(/[;\n]|,(?![^()]*\))/)).map((r) => r.trim()).filter(Boolean)) {
    const parts = row.split(/([<>≤≥])/).map((x) => x.trim());
    if (parts.length < 3 || parts.some((x) => !x)) throw new NoWay(/=/.test(row) ? `"${row}" היא משוואה. כאן צריך אי־שוויון, למשל x+2y≤4` : `לא הצלחתי לקרוא את "${row}". כותבים למשל x+2y≤4 או 0≤x≤3`);
    const sides = parts.filter((_, i) => i % 2 === 0).map((s) => {
      if (/[=≠]/.test(s)) throw new NoWay(`לא הצלחתי לקרוא את "${row}": יש בו סימן שוויון`);
      return readIn(asLatex(s), ["x", "y"], "none").e;
    });
    for (let i = 0; i + 1 < sides.length; i++) {
      if (!hasVariable(sides[i]) && !hasVariable(sides[i + 1])) throw new NoWay(`ב-"${row}" אין x ואין y`);
      out.push(relate(sides[i], REL[parts[2 * i + 1] as keyof typeof REL], sides[i + 1]));
    }
  }
  if (!out.length) throw new NoWay("כותבים לפחות אי־שוויון אחד, למשל x+2y≤4");
  if (out.length > 8) throw new NoWay("הכלי עובד עם עד 8 אי־שוויונות");
  // √x is only there for x ≥ 0
  for (const c of [...out]) for (const d of conditions(c.g)) {
    if (d.rel === "\\ne ") continue;
    const more = relate(d.e, d.rel, { t: "num", v: 0 });
    if (!out.some((o) => same(o, more))) out.push({ ...more, hidden: true });
  }
  return out;
}
/** The same side of the same line. */
function same(a: Constraint, b: Constraint): boolean {
  if (!a.quad || !b.quad) return false;
  const [p, q] = [a, b].map((c) => { const s = c.rel === "<" || c.rel === "\\le " ? -1 : 1; const n = Math.max(...c.quad!.map(Math.abs)); return c.quad!.map((x) => (s * x) / n); });
  return p.every((x, i) => Math.abs(x - q[i]) < 1e-9);
}

/** The inequalities of an equation on the board, as rows that can be typed in. null when they aren't such. */
export function fromBoard(latex: string | undefined): string[] | null {
  if (!latex || !/[<>≤≥]|\\[lg](?:e|eq|t)(?![a-z])/.test(latex) || !/y/.test(latex) || !/x/.test(latex)) return null;
  const rows = latex.replace(/\\(?:begin|end)\{(?:cases|array|aligned|gathered)\}(?:\{[^}]*\})?|\\left\\\{|\\right\./g, "").split(/\\\\|;/)
    .map((r) => signs(r.replace(/&/g, "")).replace(/\\cdot\s*/g, "·").replace(/\^\{?2\}?(?!\d)/g, "²").replace(/\^\{(\d)\}/g, "^$1").replace(/\s*([<>≤≥])\s*/g, "$1").trim()).filter(Boolean);
  try {
    readRegion(rows);
    return rows;
  } catch {
    return null;
  }
}

/** ax + by, typed as an expression. */
export function readGoal(raw: string): { a: number; b: number; c: number; e: Expr } {
  const text = raw.replace(/^\s*[a-zA-Z]\s*(?:\([^()]*\))?\s*=/, "");
  if (!text.trim()) throw new NoWay("חסרה הפונקציה שמחפשים לה מקסימום ומינימום, למשל 3x+2y");
  const e = readIn(asLatex(signs(text)), ["x", "y"], "none").e;
  const q = quadOf(e);
  if (!q || Math.abs(q[0]) > 1e-9 || Math.abs(q[1]) > 1e-9) throw new NoWay("כאן צריך ביטוי מהצורה ax+by. לפונקציה אחרת מתאים הכלי \"קיצון ולגרנז'\"");
  if (Math.abs(q[2]) + Math.abs(q[3]) < 1e-9) throw new NoWay("בביטוי צריך להיות x או y");
  return { a: q[2], b: q[3], c: q[4], e };
}
