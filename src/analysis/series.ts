import type { Answer } from "../draw/answers";
import { decimal } from "../draw/nice";
import { evaluate, isConstant, num, substitute, toNotebook as toLatex, variable, bin, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { lnGamma } from "../stats/special";
import { growth, limitOf, lnLeading, size, type Growth } from "./asymptotic";
import { equalsTo, exact } from "./exact";

/**
 * Decides whether a series converges, the way a student writes it. A verdict comes only from a test
 * whose conditions were checked; partial sums are shown as an illustration and never decide.
 */
export type Verdict = "converges" | "absolute" | "conditional" | "diverges" | "unknown";

export interface SeriesResult {
  verdict: Verdict;
  answers: Answer[];
  /** (n, aₙ) and (n, Sₙ), for the graph and the table. */
  terms: { n: number; a: number; sum: number }[];
}

const VERDICTS: Record<Verdict, string> = {
  converges: "הטור מתכנס.",
  absolute: "הטור מתכנס בהחלט.",
  conditional: "הטור מתכנס בתנאי: הוא מתכנס, אבל לא בהחלט.",
  diverges: "הטור מתבדר.",
  unknown: "לא הוכרע, בדוק ידנית.",
};

export function readTerm(latex: string): Expr {
  const f = readFunction(latex.replace(/^\s*a_\{?n\}?\s*=/, ""));
  if (f.parameters.length || (f.v !== "n" && !isConstant(f.expr, f.v))) throw new Error("האיבר הכללי צריך להיות ביטוי במשתנה n בלבד");
  return f.expr;
}

const at = (e: Expr, n: number) => evaluate(e, { n });
const next = (e: Expr) => substitute(e, "n", bin("+", variable("n"), num(1)));

/** ln|a(n)|, for terms that are too large or too small for a number: factorials and powers. */
export function lnAbs(e: Expr, n: number): number {
  if (e.t === "neg") return lnAbs(e.a, n);
  if (e.t === "bin" && e.op === "*") return lnAbs(e.a, n) + lnAbs(e.b, n);
  if (e.t === "bin" && e.op === "/") return lnAbs(e.a, n) - lnAbs(e.b, n);
  if (e.t === "bin" && e.op === "^") return at(e.b, n) * lnAbs(e.a, n);
  if (e.t === "call" && e.fn === "exp") return at(e.args[0], n);
  if (e.t === "call" && e.fn === "sqrt") return lnAbs(e.args[0], n) / 2;
  if (e.t === "call" && e.fn === "fact") return lnGamma(at(e.args[0], n) + 1);
  if (e.t === "call" && e.fn === "nCr") {
    const [a, b] = e.args.map((x) => at(x, n));
    return lnGamma(a + 1) - lnGamma(b + 1) - lnGamma(a - b + 1);
  }
  return Math.log(Math.abs(at(e, n)));
}

/** Does the term really behave like its leading part? An independent check of the engine. */
export function agrees(e: Expr, g: Growth): boolean {
  if (!g.s.terms.length) return true;
  const gaps: number[] = [];
  for (const n of [20, 60, 200, 600, 2000, 6000, 20000, 60000, 200000]) {
    let actual = lnAbs(e, n);
    if (g.osc) {
      if (!g.osc.linear) return true; // only the bound matters, and it can't be read off single terms
      const { fn, k, m } = g.osc.linear;
      actual -= Math.log(Math.abs(Math[fn](k * n + m)));
    }
    const gap = Math.abs(actual - lnLeading(g, n));
    if (Number.isFinite(gap)) gaps.push(gap);
  }
  if (gaps.length < 2) return false;
  const best = Math.min(...gaps);
  // logarithms close the gap very slowly, so shrinking is enough
  return best < 0.01 || (gaps[gaps.length - 1] < gaps[0] && best < 0.7);
}

const contains = (e: Expr, test: (x: Expr) => boolean): boolean =>
  test(e) || (e.t === "neg" ? contains(e.a, test) : e.t === "bin" ? contains(e.a, test) || contains(e.b, test) : e.t === "call" ? e.args.some((a) => contains(a, test)) : false);
const hasFactorial = (e: Expr) => contains(e, (x) => x.t === "call" && (x.fn === "fact" || x.fn === "nCr") && !isConstant(x, "n"));
const isPower = (x: Expr) => x.t === "bin" && x.op === "^" && !isConstant(x.b, "n");
/** The whole term is one n-th power, or a product of them. */
const allPowers = (e: Expr): boolean =>
  isConstant(e, "n") || (isPower(e) && !isConstant((e as Extract<Expr, { t: "bin" }>).b, "n")) || (e.t === "neg" ? allPowers(e.a) : e.t === "bin" && (e.op === "*" || e.op === "/") ? allPowers(e.a) && allPowers(e.b) : false);

const near = (a: number, b: number) => Math.abs(a - b) < 1e-9 * (1 + Math.abs(b));
const P = (p: number) => exact(p).latex;
/** 1/n^p as a student writes it. */
const oneOver = (p: number) => (near(p, 0) ? "1" : p < 0 ? `n^{${P(-p)}}` : near(p, 1) ? "\\frac{1}{n}" : near(p, 0.5) ? "\\frac{1}{\\sqrt{n}}" : `\\frac{1}{n^{${P(p)}}}`);
const abs = (s: string, sign: boolean) => (sign ? `\\left|${s}\\right|` : s);

export function firstTerm(e: Expr, from: number): void {
  for (let n = from; n < from + 40; n++) {
    if (Number.isFinite(lnAbs(e, n)) || at(e, n) === 0) continue;
    if (n > from + 20) break; // overflow far out is not a hole
    throw new Error(`האיבר לא מוגדר עבור n=${n}. התחל מערך גדול יותר של n`);
  }
}

export function analyseSeries(e: Expr, from: number): SeriesResult {
  if (!Number.isInteger(from) || from < 0 || from > 1000) throw new Error("הסכום צריך להתחיל ממספר שלם בין 0 ל-1000");
  firstTerm(e, from);
  const a = toLatex(e);
  const answers: Answer[] = [];
  const terms: SeriesResult["terms"] = [];
  let sum = 0;
  for (let n = from; n < from + 5000; n++) {
    const value = at(e, n);
    if (!Number.isFinite(value) || Math.abs(sum + value) > 1e9) break;
    sum += value;
    terms.push({ n, a: value, sum });
  }
  const signed = terms.some((t) => t.a < 0) && terms.some((t) => t.a > 0);
  const S = `\\sum_{n=${from}}^{\\infty} ${a}`;
  const push = (id: string, title: string, answer: string, question?: string) => answers.push({ id, title, answer, ...(question ? { question } : {}) });
  const done = (verdict: Verdict, how: string): SeriesResult => {
    push("verdict", "המסקנה", `$${S}$\n**${VERDICTS[verdict]}** ${how}`.trim(), `האם הטור $${S}$ מתכנס בהחלט, מתכנס בתנאי או מתבדר?`);
    return { verdict, answers, terms };
  };

  const last = terms[Math.min(terms.length, 5000) - 1];
  if (terms.length) {
    push(
      "partial",
      "סכומים חלקיים (המחשה בלבד)",
      `${terms.slice(0, 4).map((t) => `$S_{${t.n}}${equalsTo(t.sum)}$`).join(", ")}${last && terms.length > 4 ? `\n$S_{${last.n}}\\approx ${decimal(last.sum).latex}$` : ""}\nהמספרים לא מוכיחים התכנסות או התבדרות.`,
    );
  }

  const g = growth(e, "n", { at: Infinity, whole: true });
  if (!g || (!g.s.terms.length && g.s.o)) return done("unknown", "לא נמצא מבחן שאפשר לבדוק את תנאיו באופן אוטומטי.");
  if (!g.s.terms.length) return done("converges", "כל האיברים הם 0.");
  if (!agrees(e, g)) return done("unknown", "הבדיקה המספרית לא אישרה את החישוב.");

  // ---------- geometric: a formula of its own ----------
  const ratios = terms.slice(0, 8).slice(1).map((t, i) => t.a / terms[i].a);
  if (ratios.length > 3 && ratios.every((q) => near(q, ratios[0])) && !near(Math.abs(ratios[0]), 1)) {
    const q = ratios[0];
    const first = terms[0].a;
    const converges = Math.abs(q) < 1;
    push("geo", "זיהוי: טור הנדסי", `$\\frac{a_{n+1}}{a_n}=${exact(q).latex}$, מנה קבועה. ${converges ? "$|q|<1$, ולכן הטור מתכנס בהחלט." : "$|q|>1$, ולכן הטור מתבדר."}${converges ? `\n$S=\\frac{a_{${from}}}{1-q}=\\frac{${exact(first).latex}}{1-${q < 0 ? `\\left(${exact(q).latex}\\right)` : exact(q).latex}}${equalsTo(first / (1 - q))}$` : ""}`);
    return done(!converges ? "diverges" : signed ? "absolute" : "converges", converges ? `הסכום הוא $${exact(first / (1 - q)).latex}$.` : "");
  }

  // ---------- the necessary condition ----------
  const limit = limitOf(e, "n", { at: Infinity, whole: true });
  const L = typeof limit === "number" ? limit : null;
  if (limit !== 0 && limit !== null) {
    push("need", "התנאי ההכרחי", L === null ? `הגבול $\\lim_{n\\to\\infty}${a}$ לא קיים, ובפרט האיבר הכללי לא שואף ל-0.` : `$\\lim_{n\\to\\infty}${a}=${exact(L).latex}\\ne 0$`);
    return done("diverges", "האיבר הכללי לא שואף ל-0.");
  }
  if (limit === 0) push("need", "התנאי ההכרחי", `$\\lim_{n\\to\\infty}${a}=0$\nהתנאי מתקיים, אבל הוא לא מספיק. צריך מבחן.`);

  // ---------- convergence of |aₙ| (or of a bound on it) ----------
  const positive = !signed && !g.alternating && !g.osc;
  const b = positive ? "a_n" : "|a_n|";
  const A = size0(e, g, a, signed);
  const wayOut = absolute(e, g, b, A, push, signed || !positive);
  if (wayOut === "converges") return done(positive ? "converges" : "absolute", "");
  if (wayOut === "diverges" && !g.alternating && !g.osc) return done("diverges", signed ? "החל ממקום מסוים לכל האיברים אותו סימן, ולכן אין התכנסות בתנאי." : "");

  // ---------- conditional convergence ----------
  const smaller = size(g) === -1;
  if (g.alternating && !g.osc && g.smooth && smaller) {
    const k = decreasingFrom(terms);
    if (k !== null) {
      push("leibniz", "מבחן לייבניץ", `הטור מתחלף סימן. $b_n=|a_n|$ יורדת${k > from ? ` החל מ-$n=${k}$` : ""} ושואפת ל-0, ולכן הטור מתכנס.`);
      return done(wayOut === "diverges" ? "conditional" : "unknown", wayOut === "diverges" ? "" : "הטור מתכנס לפי לייבניץ, אבל ההתכנסות בהחלט לא הוכרעה.");
    }
  }
  if (g.osc?.linear && !g.alternating && g.smooth && smaller) {
    const { fn, k, m } = g.osc.linear;
    const arg = `${near(k, 1) ? "" : exact(k).latex}n${m ? `+${exact(m).latex}` : ""}`;
    const whole = near(k / (2 * Math.PI), Math.round(k / (2 * Math.PI)));
    if (!whole) {
      push("dirichlet", "מבחן דיריכלה", `הסכומים החלקיים של $\\${fn}\\left(${arg}\\right)$ חסומים, והגורם השני יורד ל-0 החל ממקום מסוים. לכן הטור מתכנס.`);
      if (wayOut === "bound-diverges" && !near(k / Math.PI, Math.round(k / Math.PI))) {
        const [square, sign] = fn === "sin" ? ["\\sin^2", "-"] : ["\\cos^2", "+"];
        push("not-abs", "למה לא בהחלט", `$|\\${fn} t|\\ge ${square} t=\\frac{1${sign}\\cos 2t}{2}$.\nהחלק עם $\\frac{1}{2}$ נותן טור מתבדר, והחלק עם $\\cos 2t$ מתכנס לפי דיריכלה. לכן $\\sum|a_n|$ מתבדר.`);
        return done("conditional", "");
      }
      return done("unknown", "הטור מתכנס לפי דיריכלה, אבל ההתכנסות בהחלט לא הוכרעה.");
    }
  }
  return done("unknown", g.smooth ? "" : "הסימן מתחלף, אבל לא בטוח שהגודל יורד. אי אפשר להשתמש בלייבניץ.");
}

/** What |aₙ| looks like in a formula: without (−1)^n when it is easy to drop. */
function size0(e: Expr, g: Growth, a: string, signed: boolean): string {
  const s = sizeExpr(e, g, signed);
  return s ? toLatex(s) : `\\left|${a}\\right|`;
}
/** The same as an expression, null when |·| has to stay. */
function sizeExpr(e: Expr, g: Growth, signed: boolean): Expr | null {
  if (!signed) return e;
  if (g.osc) return null;
  const strip = (x: Expr): Expr => {
    if (x.t === "neg") return strip(x.a);
    if (x.t === "bin" && (x.op === "*" || x.op === "/")) return bin(x.op, strip(x.a), strip(x.b));
    if (x.t === "bin" && x.op === "^" && isConstant(x.a, "n") && evaluate(x.a, {}) < 0) return evaluate(x.a, {}) === -1 ? num(1) : bin("^", num(-evaluate(x.a, {})), x.b);
    if (x.t === "call" && x.fn === "cos" && isAlternating(x)) return num(1);
    return x;
  };
  const s = strip(e);
  const equal = [3, 4, 7, 12].every((n) => near(at(s, n), Math.abs(at(e, n))));
  return equal ? s : null;
}
const isAlternating = (x: Expr) => [1, 2, 3, 4].every((n) => near(Math.abs(at(x, n)), 1));

type Push = (id: string, title: string, answer: string) => void;

function absolute(e: Expr, g: Growth, b: string, A: string, push: Push, signed: boolean): "converges" | "diverges" | "bound-diverges" {
  const top = g.s.terms[0];
  const c = Math.abs(top.c);
  const p = -top.a;
  const ratio = `\\frac{a_{n+1}}{a_n}`;
  const osc = !!g.osc;
  const intro = signed ? "בודקים קודם התכנסות בהחלט, כלומר את $\\sum|a_n|$. " : "";
  const bound = osc ? `$|\\sin|$ ו-$|\\cos|$ הם לכל היותר 1, ולכן $|a_n|$ חסום על ידי טור חיובי. ` : "";
  const no = osc ? "bound-diverges" : "diverges";

  if (g.big.length) {
    const r = g.big[0];
    const linear = near(r.a, 1) && r.b === 0 && r.d === 0;
    const fast = r.a > 1 + 1e-9 || (near(r.a, 1) && (r.b > 0 || (r.b === 0 && r.d > 0)));
    if (linear || fast) {
      const q = linear ? Math.exp(r.c) : 0; // growing terms were stopped by the necessary condition
      const reason = hasFactorial(e) ? "יש עצרת, ולכן מתאים מבחן המנה." : allPowers(e) ? "כל האיבר הוא חזקה עם n במעריך, ולכן מתאים מבחן השורש." : "יש n במעריך, ולכן מתאים מבחן המנה או השורש.";
      if (osc) {
        push("root", "מבחן השורש על החסם", `${bound}${reason}\n$\\sqrt[n]{b_n}\\to ${exact(q).latex}<1$, ולכן הטור מתכנס בהחלט.`);
      } else if (!hasFactorial(e) && allPowers(e)) {
        push("root", "מבחן השורש", `${intro}${reason}\n$\\lim_{n\\to\\infty}\\sqrt[n]{${A}}=${exact(q).latex}<1$`);
      } else {
        const shifted = size0(next(e), g, toLatex(next(e)), signed);
        const s = sizeExpr(e, g, signed);
        // dividing by a fraction is multiplying by its inverse
        const quotient = s?.t === "bin" && s.op === "/" ? `${shifted} \\cdot ${toLatex(bin("/", s.b, s.a))}` : `\\frac{${shifted}}{${A}}`;
        push("ratio", "מבחן המנה", `${intro}${reason}\n$$\\lim_{n\\to\\infty}${abs(ratio, signed)}=\\lim_{n\\to\\infty}${quotient}=${exact(q).latex}<1$$`);
      }
      return "converges";
    }
    // √n in the exponent: slower than a geometric series, faster than any power
    push("ratio", "מבחן המנה", `$\\lim_{n\\to\\infty}${abs(ratio, signed)}=1$, ולכן אין מסקנה.`);
    push("compare", "מבחן ההשוואה", `${intro}${bound}$\\lim_{n\\to\\infty}n^2 \\cdot ${b}=0$, ולכן החל ממקום מסוים $${b}\\le\\frac{1}{n^2}$. הטור $\\sum\\frac{1}{n^2}$ מתכנס.`);
    return "converges";
  }

  if (!osc) push("ratio", "מבחן המנה והשורש", `$\\lim_{n\\to\\infty}${abs(ratio, signed)}=1$, ולכן אין מסקנה. כך קורה בכל איבר שמתנהג כמו חזקה של n.`);
  const exactPower = g.s.terms.length === 1 && !g.s.o && top.b === 0 && top.d === 0;
  if (top.b === 0 && top.d === 0) {
    const verdict = p > 1 + 1e-9;
    const rule = `$\\sum ${oneOver(p)}$ ${verdict ? "מתכנס" : "מתבדר"} כי $p=${P(p)}${verdict ? ">1" : "\\le 1"}$`;
    if (osc) push("compare", "מבחן ההשוואה", verdict ? `${bound}החסם מתנהג כמו $${oneOver(p)}$, ו${rule.replace("$\\sum", "-$\\sum")}. לכן הטור מתכנס בהחלט.` : `${bound}החסם מתנהג כמו $${oneOver(p)}$, ו${rule.replace("$\\sum", "-$\\sum")}. חסם עליון מתבדר לא נותן מסקנה.`);
    else if (exactPower) push("p", "טור p", `${intro}$${b}=${A}$. ${rule}.`);
    else push("limit-compare", "מבחן ההשוואה הגבולי", `${intro}החזקות הגבוהות קובעות: משווים ל-$${oneOver(p)}$.\n$$\\lim_{n\\to\\infty}${near(p, 0) ? "" : near(p, 1) ? "n \\cdot " : `n^{${P(p)}} \\cdot `}${/[+-]/.test(A.replace(/\{[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, "")) ? `\\left(${A}\\right)` : A}${equalsTo(c)}$$\nהגבול חיובי וסופי, ולכן שני הטורים מתנהגים אותו דבר. ${rule}.`);
    return verdict ? "converges" : no;
  }

  // ---------- logarithms ----------
  if (!near(p, 1)) {
    const verdict = p > 1;
    const s = verdict ? (p + 1) / 2 : 1;
    if (verdict) push("compare", "מבחן ההשוואה", `${intro}${bound}לוגריתם גדל לאט מכל חזקה, ולכן משווים ל-$${oneOver(s)}$.\n$\\lim_{n\\to\\infty}\\frac{${b}}{${oneOver(s)}}=0$, ו-$\\sum ${oneOver(s)}$ מתכנס כי $${P(s)}>1$.`);
    else push("compare", "מבחן ההשוואה", `${intro}${bound}$\\lim_{n\\to\\infty}n \\cdot ${osc ? "b_n" : b}=\\infty$, ולכן החל ממקום מסוים $${osc ? "b_n" : b}\\ge\\frac{1}{n}$. הטור ההרמוני מתבדר.`);
    return verdict ? "converges" : no;
  }
  const [q, d] = [-top.b, -top.d];
  if (q < 0 || (q === 0 && d < 0)) {
    push("compare", "מבחן ההשוואה", `${intro}${bound}$\\lim_{n\\to\\infty}n \\cdot ${osc ? "b_n" : b}=\\infty$, ולכן החל ממקום מסוים $${osc ? "b_n" : b}\\ge\\frac{1}{n}$. הטור ההרמוני מתבדר.`);
    return no;
  }
  const verdict = q > 1 + 1e-9 || (near(q, 1) && d > 1 + 1e-9);
  const LN = "\\ln x";
  const power = (base: string, k: number) => (near(k, 0) ? "" : near(k, 1) ? base : `\\left(${base}\\right)^{${P(k)}}`);
  const integrand = `\\frac{1}{x ${power(LN, q)}${d ? ` ${power("\\ln\\ln x", d)}` : ""}}`;
  const inner = near(q, 1) && d ? "\\ln\\ln x" : LN;
  const k = near(q, 1) && d ? d : q;
  const same = g.s.terms.length === 1 && !g.s.o && near(c, 1);
  push("integral", "מבחן האינטגרל", `${intro}${bound}${same ? "" : `האיבר מתנהג כמו $${integrand.replace(/x/g, "n")}$ (הגבול של היחס הוא $${exact(c).latex}$). `}הפונקציה חיובית ויורדת. מציבים $u=${inner}$:\n$$\\int^{\\infty}${integrand}\\,dx=\\int^{\\infty}\\frac{du}{${near(k, 0) ? "1" : near(k, 1) ? "u" : `u^{${P(k)}}`}}$$\nהאינטגרל ${verdict ? "מתכנס" : "מתבדר"} כי $${P(k)}${verdict ? ">1" : "\\le 1"}$, ולכן גם הטור.`);
  return verdict ? "converges" : no;
}

/** From which n on the sizes keep decreasing, looking at the computed terms. */
function decreasingFrom(terms: SeriesResult["terms"]): number | null {
  let from = terms[0]?.n ?? null;
  for (let i = 1; i < terms.length; i++) if (Math.abs(terms[i].a) > Math.abs(terms[i - 1].a) * (1 + 1e-12)) from = terms[i].n;
  return terms.length < 10 || (from !== null && from > terms[terms.length - 1].n / 2) ? null : from;
}

// ---------- sequences ----------

export interface SequenceResult {
  answers: Answer[];
  terms: SeriesResult["terms"];
  /** The limit, for the dashed line on the graph. */
  limit: number | null;
}

function sequenceTable(values: number[], from: number): SeriesResult["terms"] {
  let sum = 0;
  return values.map((a, i) => ({ n: from + i, a, sum: (sum += a) }));
}

const listTerms = (terms: SeriesResult["terms"]) => terms.slice(0, 6).map((t) => `$a_{${t.n}}${equalsTo(t.a)}$`).join(", ");

function monotone(terms: SeriesResult["terms"]): string {
  const steps = terms.slice(1).map((t, i) => t.a - terms[i].a);
  const tiny = 1e-13;
  const up = (from: number) => steps.slice(from).every((d, i) => d >= -tiny * (1 + Math.abs(terms[from + i].a)));
  const down = (from: number) => steps.slice(from).every((d, i) => d <= tiny * (1 + Math.abs(terms[from + i].a)));
  for (let k = 0; k < Math.min(30, steps.length - 10); k++) {
    const start = k === 0 ? "" : ` החל מ-$n=${terms[k].n}$`;
    if (up(k) && down(k)) return `קבועה${start}`;
    if (up(k)) return `עולה${start}`;
    if (down(k)) return `יורדת${start}`;
  }
  return "לא מונוטונית";
}

export function analyseSequence(e: Expr, from: number): SequenceResult {
  if (!Number.isInteger(from) || from < 0 || from > 1000) throw new Error("הסדרה צריכה להתחיל ממספר שלם בין 0 ל-1000");
  firstTerm(e, from);
  const a = toLatex(e);
  const values: number[] = [];
  for (let n = from; n < from + 400 && Number.isFinite(at(e, n)); n++) values.push(at(e, n));
  const terms = sequenceTable(values, from);
  const g = growth(e, "n", { at: Infinity, whole: true });
  const L = g && agrees(e, g) ? limitOf(e, "n", { at: Infinity, whole: true }) : null;
  const limit = typeof L === "number" ? L : null;
  const answers: Answer[] = [
    { id: "terms", title: "האיברים הראשונים", answer: listTerms(terms) },
    { id: "monotone", title: "מונוטוניות", answer: `הסדרה ${monotone(terms)}.\nנבדק מספרית על ${terms.length} איברים. להוכחה בודקים את הסימן של $a_{n+1}-a_n$.`, question: `האם הסדרה $a_n=${a}$ מונוטונית?` },
    {
      id: "limit",
      title: "הגבול",
      question: `חשב את $\\lim_{n\\to\\infty}${a}$.`,
      verified: L !== null,
      answer: L === null ? "הגבול לא הוכרע." : L === "none" ? `הגבול לא קיים: יש שתי תתי-סדרות עם גבולות שונים, או תנודה שלא דועכת.` : `$\\lim_{n\\to\\infty}${a}${equalsTo(L)}$${Number.isFinite(L) ? "\nהסדרה מתכנסת, ולכן היא גם חסומה." : "\nהסדרה לא חסומה ומתבדרת."}`,
    },
  ];
  return { answers, terms, limit: limit !== null && Number.isFinite(limit) ? limit : null };
}

/** a₍ₙ₊₁₎ = f(aₙ). The limit is only suggested by the numbers, so the proof steps are what matters. */
export function analyseRecursion(rule: Expr, first: number, from = 1): SequenceResult {
  const values = [first];
  while (values.length < 400) {
    const value = evaluate(rule, { a: values[values.length - 1], n: from + values.length - 1 });
    if (!Number.isFinite(value) || Math.abs(value) > 1e12) break;
    values.push(value);
  }
  if (values.length < 2) throw new Error("הכלל לא נותן איבר שני. בדוק את האיבר הראשון");
  const terms = sequenceTable(values, from);
  const [x, y] = values.slice(-2);
  const settled = values.length === 400 && Math.abs(x - y) < 1e-10 * (1 + Math.abs(y));
  const f = toLatex(rule);
  const usesN = !isConstant(rule, "n");
  const equation = f.replace(/(?<![\\a-zA-Z])a(?![a-zA-Z])/g, "L");
  const direction = monotone(terms);
  const answers: Answer[] = [
    { id: "terms", title: "האיברים הראשונים", answer: listTerms(terms) },
    { id: "monotone", title: "מונוטוניות וחסימות", answer: `הסדרה ${direction}.${settled ? `\nכל האיברים בין $${decimal(Math.min(...values)).latex}$ ל-$${decimal(Math.max(...values)).latex}$.` : ""}\nנבדק מספרית. את ההוכחה כותבים באינדוקציה.` },
    ...(usesN ? [] : [{ id: "candidates", title: "המועמדים לגבול", answer: `אם $a_n\\to L$ אז $L$ פותר את המשוואה $L=${equation}$.` }]),
    {
      id: "limit",
      title: "הגבול",
      verified: false,
      answer: settled ? `לפי המספרים $a_n\\to ${exact(y).latex}$.\nכדי להוכיח: מונוטונית וחסומה, ולכן מתכנסת. אחר כך פותרים את המשוואה של $L$.` : "לפי המספרים אין גבול סופי.",
    },
  ];
  return { answers, terms: terms.slice(0, 60), limit: settled ? y : null };
}
