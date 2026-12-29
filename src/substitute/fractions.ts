import { degree, hasVariable, termsOf, toRational, type Poly } from "../analysis/poly";
import { lettersIn } from "../calc/read";
import { parseExpr, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { isSum, tex, writePoly } from "../steps/common";
import { E, quotientOf } from "../steps/division";
import { fractionsOf, type Term } from "../steps/fractions";
import { endOf, integralIn } from "./integral";
import { continued, GENERAL, lastEqual } from "./last";

/** Partial fractions of a line that is on the board, one line after the other. Pure. */

/** How the constants are found: by the roots of the denominator, or by comparing coefficients. */
export type Way = "roots" | "powers";
/** What a line that came out remembers, to go on from it: the first line and the way. */
export interface SplitMark { of: string; way: Way }
export interface SplitLine {
  latex: string;
  /** What this line is, for the teacher, before it's shown. */
  what: string;
}

interface Source {
  f: Expr;
  v: string;
  /** What is written before the fraction or the integral: "f(x)=", "I=3", "". */
  head: string;
  /** The fraction or the integral itself, as it's written. */
  own: string;
  integral?: { from?: string; to?: string };
}
/** A fraction of polynomials that is the end of the line, or the integral of one. */
function sourceOf(latex: string): Source | null {
  const I = integralIn(latex);
  if (I) return { f: I.f, v: I.v, head: I.before, own: latex.slice(latex.lastIndexOf("\\int")).trim(), integral: { from: I.from, to: I.to } };
  if (/\\(?:int|lim|sum|begin|le|ge|ne)(?![a-zA-Z])|[<>&]/.test(latex)) return null;
  const at = lastEqual(latex) + 1;
  const own = latex.slice(at).trim();
  if (!/\\[dt]?frac|\//.test(own) || GENERAL.test(own)) return null;
  try {
    const f = parseExpr(latexToGgb(own).ggb);
    const letters = lettersIn(f);
    return letters.length === 1 ? { f, v: letters[0], head: latex.slice(0, at).trim(), own } : null;
  } catch {
    return null;
  }
}

/** The denominator is a product of these factors already. */
function isFactored(f: Expr, v: string, bases: readonly Poly[]): boolean {
  if (f.t !== "bin" || f.op !== "/") return false;
  const own = new Map<string, number>();
  const walk = (e: Expr): void => {
    if (e.t === "bin" && e.op === "*") { walk(e.a); walk(e.b); }
    else if (e.t === "bin" && e.op === "^" && !hasVariable(e.b)) walk(e.a);
    else if (hasVariable(e)) { const p = toRational(e, v)?.[0]; own.set(tex(e), p ? degree(p) : 0); }
  };
  walk(f.b);
  const sizes = (list: readonly number[]) => [...list].sort().join();
  return sizes([...own.values()]) === sizes(bases.map(degree));
}

const CLEARED = "כופלים במכנה המשותף";
/** All the lines after the first one. Throws the reason when there is nothing to split. */
export function splitLines({ of, way }: SplitMark): SplitLine[] {
  const source = sourceOf(of);
  if (!source) throw new Error("לא מצאתי כאן שבר של פולינומים.");
  const { f, v, own, integral } = source;
  if (isSum(f) && termsOf(f).filter((t) => { const q = quotientOf(t, v); return q && degree(q[1]) > 0; }).length > 1) throw new Error("זה כבר סכום של שברים.");
  const s = fractionsOf(f, v);
  if (!s.verified) throw new Error("הבדיקה המספרית לא אישרה את הפירוק הזה.");
  const lines: SplitLine[] = [];
  // a line that is written already isn't written again
  const line = (what: string, latex: string) => void (plain(latex).replace(/^=/, "") !== plain(of) && lines.push({ what, latex }));

  const before = continued(source.head);
  const sign = `\\int${integral?.from === undefined ? "" : `_{${integral.from}}^{${integral.to}}`}`;
  /** `sum`: it has more than one term. */
  const inside = (body: string, sum: boolean) => (integral ? `${sign} ${sum ? `\\left(${body}\\right)` : body}\\,d${v}` : body);
  const whole = s.whole.length ? writePoly(s.whole, v) : "";
  const wide = s.whole.filter((c) => c).length > 1;
  // I=3∫…, x²-∫…
  const tail = source.head.slice(lastEqual(source.head) + 1).trim();
  // 3·2∫ isn't 32∫, and 2·½ isn't two and a half
  const glued = (body: string) => !/[-+]$/.test(tail) && /^(\d|\\frac\{\d+\}\{\d+\})/.test(body);
  const around = (body: string, sum: boolean) => (tail && ((sum && !tail.endsWith("+")) || body.startsWith("-") || glued(body)) ? `\\left(${body}\\right)` : body);
  const next = (body: string, sum: boolean) => `${before || "="}${around(body, sum)}`;

  if (whole) line("מחלקים קודם, כי החזקה במונה לא קטנה מזו שבמכנה", s.rest === null ? next(inside(whole, wide), !integral && wide) : next(inside(`${whole}+${s.rest}`, true), !integral));
  if (s.rest === null) return lines;
  if (whole || !isFactored(f, v, s.bases)) line("מפרקים את המכנה לגורמים", next(inside(whole ? `${whole}+${s.factored}` : s.factored, !!whole), !integral && !!whole));
  line(`הצורה של הפירוק: ${s.why}`, `${s.factored}=${s.form}`);
  line(CLEARED, s.cleared);
  if (way === "roots") {
    for (const { at, line: found } of s.roots) line(`מציבים $${at}$: כל המחוברים האחרים מתאפסים`, `${at}:\\quad ${found}`);
    if (s.left) {
      line(`משווים מקדמים של ${s.left.powers}`, s.left.system);
      line("מוצאים מכאן את הקבועים שנשארו", s.left.values);
    }
  } else {
    line("פותחים סוגריים ומסדרים לפי חזקות", `${s.cleared.slice(0, s.cleared.indexOf("="))}=${s.expanded}`);
    line(`משווים מקדמים של ${s.all.powers}`, s.all.system);
    line("פותרים את המערכת", s.all.values);
  }

  // the constants are far from the first line, so it's written again when it has no name
  const start = before || `${own}=`;
  if (!integral) line("הפירוק", `${start}${around(s.answer, true)}`);
  else if (canPart(integral, s.bases)) {
    const parts = [...(whole ? [`${sign} ${wide ? `\\left(${whole}\\right)` : whole}\\,d${v}`] : []), ...s.terms.map((t, i) => termOf(t, v, sign, !i && !whole))];
    line("אינטגרל לכל שבר בנפרד", `${start}${around(parts.join(""), parts.length > 1)}`);
  } else line("הפירוק בתוך אינטגרל אחד. לא מפצלים כאן לאינטגרלים נפרדים, כי כל אחד מהם לבדו עלול להתבדר", `${start}${inside(s.answer, true)}`);
  return lines;
}

/** Whether each fraction has an integral of its own: not up to infinity, and not where a denominator is zero. */
function canPart({ from, to }: { from?: string; to?: string }, bases: readonly Poly[]): boolean {
  if (from === undefined) return true;
  const ends = [endOf(from), endOf(to!)];
  if (ends.some((e) => e.letters || !Number.isFinite(e.value))) return false;
  const [a, b] = ends.map((e) => e.value).sort((x, y) => x - y);
  return !bases.some((p) => degree(p) === 1 && -p[0] / p[1] >= a - 1e-9 && -p[0] / p[1] <= b + 1e-9);
}
/** −(7/3)∫1/(x−2) dx */
function termOf({ up, down, top, low }: Term, v: string, sign: string, first: boolean): string {
  const c = E(Math.abs(up) / down);
  return `${up < 0 ? "-" : first ? "" : "+"}${c === "1" ? "" : c}${sign} \\frac{${writePoly(top, v)}}{${low}}\\,d${v}`;
}

const plain = (latex: string) => latex.replace(/\\[,;: ]|\\left|\\right|[{}\s]/g, "");
/** Where a line stands on the way: what is left of it, and whether the way can still be changed. null: it is the last line. A line that was changed by hand begins a way of its own. */
export function splitFrom(latex: string, mark: SplitMark | undefined, way: Way): { mark: SplitMark; next: SplitLine[]; open: boolean } | null {
  if (mark) {
    const lines = splitLines(mark);
    const at = lines.findIndex((l) => plain(l.latex) === plain(latex));
    if (at === lines.length - 1) return null;
    if (at > lines.findIndex((l) => l.what === CLEARED)) return { mark, next: lines.slice(at + 1), open: false };
    if (at >= 0) return { mark: { ...mark, way }, next: splitLines({ ...mark, way }).slice(at + 1), open: true };
  }
  const own = { of: latex, way };
  return { mark: own, next: splitLines(own), open: true };
}
/** Whether an equation has the button. */
export function canSplit(latex: string, mark?: SplitMark): boolean {
  try {
    const s = mark ? null : sourceOf(latex);
    return (!!mark || (!!s && !!quotientOf(s.f, s.v))) && splitFrom(latex, mark, "roots") !== null;
  } catch {
    return false;
  }
}
