import { constant, degree, polyAdd, polyAt, polyMul, powerOf, scaled, toRational, trim, type Poly } from "../analysis/poly";
import { bin, evaluate, num, variable, type Expr } from "../investigate/expr";
import { fraction, gcd, Notes, NoWay, samePoly, tex, writePoly, type Solved } from "./common";

/** Dividing polynomials the way it's written in a notebook. */
export type Layout = "top" | "side";
export interface Division { f: Expr; v: string; layout: Layout }

export const E = (c: number) => tex(constant(c));
const paren = (c: number) => (c < 0 || !Number.isInteger(c) ? `\\left(${E(c)}\\right)` : E(c));
export const clean = (p: Poly): Poly => trim(p.map((c) => (Math.abs(c) < 1e-9 ? 0 : c)));

/** The top and the bottom as polynomials, without cancelling. null when this isn't a quotient of polynomials. */
export function quotientOf(f: Expr, v: string): [Poly, Poly] | null {
  let r: [Poly, Poly] | null;
  try { r = toRational(f, v); } catch { return null; }
  if (!r || degree(r[1]) < 1 || degree(r[0]) < 0) return null;
  // whole coefficients on both sides
  const all = [...r[0], ...r[1]].map((c) => fraction(c, 60));
  return all.some((x) => !x) ? null : [clean(r[0]), clean(r[1])];
}
export const canDivide = (f: Expr, v: string) => { const q = quotientOf(f, v); return !!q && degree(q[0]) >= degree(q[1]); };
export const canSplit = (f: Expr, v: string) => { const q = quotientOf(f, v); return !!q && degree(q[1]) >= 2; };

// ---------- the picture ----------

const term = (c: number, k: number, v: string) => tex(k === 0 ? constant(c) : c === 0 ? bin("^", variable(v), num(k)) : scaled(c, powerOf(variable(v), k)));
/** "+0x": a power that is missing keeps its place. */
const cell = (c: number, k: number, v: string, first: boolean) => {
  const body = c === 0 ? (k ? `0${tex(powerOf(variable(v), k))}` : "0") : term(c, k, v);
  return first || body.startsWith("-") ? body : `+${body}`;
};

interface Row { from: number; to: number; p: Poly }
/** Every power has a column of a fixed width, so that a line can run under several of them. */
export function picture(P: Poly, D: Poly, v: string, layout: Layout): string {
  const n = degree(P);
  const m = degree(D);
  const rows: { minus: Row; rest: Row | null }[] = [];
  const Q: Poly = new Array(n - m + 1).fill(0);
  let rest = P;
  for (let k = n - m; k >= 0; k--) {
    const c = (rest[k + m] ?? 0) / D[m];
    if (Math.abs(c) < 1e-12) continue;
    Q[k] = c;
    const by = clean(polyMul(D, [...new Array(k).fill(0), c]));
    rest = clean(polyAdd(rest, by, -1));
    const low = by.findIndex((x) => x !== 0);
    rows.push({ minus: { from: k + m, to: low, p: by }, rest: { from: Math.max(0, degree(rest)), to: 0, p: rest } });
  }
  const at = (row: Row, k: number) => (k <= row.from && k >= row.to ? cell(row.p[k] ?? 0, k, v, k === row.from) : "");
  const all: Row[] = [{ from: n, to: 0, p: P }, ...rows.flatMap((r) => (r.rest ? [r.minus, r.rest] : [r.minus]))];
  const quotient: Row = { from: n - m, to: 0, p: Q };
  const size = (s: string) => s.replace(/\\frac\{([^{}]*)\}\{([^{}]*)\}/g, (_, a: string, b: string) => (a.length > b.length ? a : b)).replace(/\\[a-z]+|[{}^\s]/g, "").length;
  const widest = Array.from({ length: n + 1 }, (_, k) => [...all, ...(layout === "top" ? [quotient] : [])].map((r) => at(r, k)).concat(`+${v}`).reduce((a, b) => (size(b) > size(a) ? b : a)));
  const gap = "\\,";
  const box = (k: number, s: string) => `${gap}\\phantom{${widest[k]}}${s ? `\\llap{${s}}` : ""}`;
  const above = Array.from({ length: n - m + 1 }, (_, i) => box(n - m - i, Q[n - m - i] ? at(quotient, n - m - i) : "")).join("");
  const span = (from: number, to: number, row: Row | null) => Array.from({ length: Math.max(0, from - to + 1) }, (_, i) => box(from - i, row ? at(row, from - i) : "")).join("");
  const body = rows.flatMap(({ minus, rest: r }) => [
    `-\\Big(\\underline{${span(minus.from, minus.to, minus)}}\\rlap{\\Big)}${span(minus.to - 1, 0, null)}`,
    ...(r ? [span(r.from, 0, r)] : []),
  ]);
  if (layout === "top") {
    const head = [above, `${writePoly(D, v)}\\ \\Big)\\overline{${span(n, 0, all[0])}}`];
    // the bracket that closes a row may stand outside of the last column
    return `\\begin{array}{r} ${[...head, ...body].map((x) => `${x}\\phantom{\\Big)}`).join(" \\\\ ")} \\end{array}`;
  }
  const lines = [`${span(n, 0, all[0])} & :\\left(${writePoly(D, v)}\\right)=${writePoly(Q, v)}`, ...body.map((x) => `${x} & `)];
  return `\\begin{array}{rl} ${lines.join(" \\\\ ")} \\end{array}`;
}

// ---------- the division ----------

export function solveDivision({ f, v, layout }: Division): Solved {
  const both = quotientOf(f, v);
  if (!both) throw new NoWay("כדי לחלק צריך שבר שבו גם המונה וגם המכנה הם פולינומים");
  const [P, D] = both;
  if (degree(P) < degree(D)) throw new NoWay("החזקה הגבוהה במונה קטנה מזו שבמכנה, ולכן אין מה לחלק. אפשר לפרק לשברים חלקיים");
  const notes = new Notes();
  notes.say("מחלקים את הפולינומים", `\\left(${writePoly(P, v)}\\right):\\left(${writePoly(D, v)}\\right)`);
  const missing = P.slice(0, -1).some((c) => c === 0);
  if (missing) notes.tell("במחולק חסרות חזקות. משאירים להן מקום וכותבים אותן עם המקדם 0.");
  const { Q, R } = rounds(P, D, v, notes);
  notes.aside(layout === "top" ? "כל החילוק ביחד: המנה למעלה, והמחלק משמאל" : "כל החילוק ביחד: המנה אחרי סימן השוויון, והשאריות יורדות מתחת למחולק", picture(P, D, v, layout));
  const q = writePoly(Q, v);
  const zero = degree(R) < 0;
  notes.aside(zero ? "השארית היא אפס, ולכן הפולינום מתחלק בלי שארית" : `החזקה של השארית קטנה מהחזקה של המחלק, ולכן עוצרים. השארית היא $${writePoly(R, v)}$`, `${writePoly(P, v)}=\\left(${writePoly(D, v)}\\right)${Q.filter((c) => c).length > 1 ? `\\left(${q}\\right)` : `\\cdot ${q.startsWith("-") ? `\\left(${q}\\right)` : q}`}${zero ? "" : plus(R, v)}`);
  // −11/(2(2x − 3)) and not (−11/2)/(2x − 3)
  const many = R.map((c) => fraction(c, 5000)?.[1] ?? 1).reduce((a, b) => (a * b) / gcd(a, b), 1);
  const minus = !zero && R[degree(R)] < 0 && R.filter((c) => c).length === 1;
  const over = R.map((c) => Math.round(c * many * (minus ? -1 : 1) * 1e9) / 1e9);
  const answer = zero ? q : `${q}${minus ? "-" : "+"}\\frac{${writePoly(over, v)}}{${many === 1 ? writePoly(D, v) : `${many}\\left(${writePoly(D, v)}\\right)`}}`;
  if (!zero) notes.say("וכשבר", `\\frac{${writePoly(P, v)}}{${writePoly(D, v)}}=${answer}`);
  if (degree(D) === 1) {
    const a = -D[0] / D[1];
    const value = polyAt(P, a);
    notes.aside(`בדיקה לפי משפט השארית: השארית בחלוקה ב-$${writePoly(D, v)}$ היא הערך של הפולינום ב-$${v}=${E(a)}$`, `P\\left(${E(a)}\\right)=${P.map((c, k) => ({ c, k })).filter((x) => x.c).reverse().map(({ c, k }, i) => `${c < 0 ? "-" : i ? "+" : ""}${k ? `${Math.abs(c) === 1 ? "" : `${E(Math.abs(c))}\\cdot `}${paren(a)}${k > 1 ? `^{${k}}` : ""}` : E(Math.abs(c))}`).join("")}=${E(value)}`);
  }
  const back = clean(polyAdd(polyMul(D, Q), R));
  const xs = [0.37, 1.63, -2.41, 3.3];
  const verified = samePoly(back.map((c) => Math.round(c * 1e9) / 1e9), P.map((c) => Math.round(c * 1e9) / 1e9)) && xs.every((x) => Math.abs(polyAt(Q, x) + polyAt(R, x) / polyAt(D, x) - evaluate(f, { [v]: x })) < 1e-7 * (1 + Math.abs(evaluate(f, { [v]: x }))));
  return { steps: notes.steps, answer, verified };
}
const plus = (R: Poly, v: string) => { const r = writePoly(R, v); return r.startsWith("-") && R.filter((c) => c).length === 1 ? r : R.filter((c) => c).length === 1 ? `+${r}` : `+\\left(${r}\\right)`; };

function rounds(P: Poly, D: Poly, v: string, notes: Notes): { Q: Poly; R: Poly } {
  const m = degree(D);
  let rest = P;
  const Q: Poly = new Array(degree(P) - m + 1).fill(0);
  let i = 0;
  while (degree(rest) >= m) {
    const k = degree(rest) - m;
    const c = rest[degree(rest)] / D[m];
    Q[k] = c;
    const by = clean(polyMul(D, [...new Array(k).fill(0), c]));
    const lead = term(rest[degree(rest)], degree(rest), v);
    const next = clean(polyAdd(rest, by, -1));
    const t = term(c, k, v);
    notes.aside(i ? "שוב: מחלקים את האיבר המוביל, כופלים ומחסירים" : `מחלקים את האיבר המוביל באיבר המוביל של המחלק, כופלים את התוצאה בכל המחלק ומחסירים`, `\\frac{${lead}}{${term(D[m], m, v)}}=${t},\\qquad ${t.startsWith("-") ? `\\left(${t}\\right)` : t}\\left(${writePoly(D, v)}\\right)=${writePoly(by, v)},\\qquad \\text{${"נשאר"}: }${degree(next) < 0 ? "0" : writePoly(next, v)}`);
    rest = next;
    i++;
  }
  return { Q: trim(Q), R: rest };
}
