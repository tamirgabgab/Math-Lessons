import { nice } from "../draw/nice";
import type { Step } from "../linalg/answers";
import { setting, type El, type Setting } from "../linalg/cases";
import { combination, compound, div, evaluate, fractions, joinTerms, numericRoots, polyAdd, polyDivide, polyGcd, polyMul, polyScale, polyShift, Q, rat, rootsOf, times1, toNumber, type Frac, type Poly, type Rat } from "../linalg/field";
import { linearForm, plainMath, readValue } from "../linalg/read";
import { NoWay } from "../steps/common";
import { readOde, splitOde } from "./read";

/**
 * y'' + p(x)y' + q(x)y = 0 around an ordinary point, by y = Σ aₙ(x − x₀)ⁿ. The coefficients are polynomials, with at most
 * one letter (the λ of Hermite and Legendre), and everything is exact. Singular points are left out on purpose.
 */

export interface SeriesOde {
  s: Setting;
  source: string;
  /** Polynomials in x: A y'' + B y' + C y = 0, without a common factor. */
  A: Poly<Rat>;
  B: Poly<El>;
  C: Poly<El>;
  /** y(x₀) and y'(x₀), where they are given. */
  at: Rat | null;
  values: [El | null, El | null];
}

export function readSeriesOde(latex: string): SeriesOde {
  const { source, sides, conditions } = splitOde(latex);
  if (!/ Q /.test(sides.join())) throw new NoWay("הפתרון בטור הוא למשוואה מסדר שני, ולכן צריך להופיע בה y''");
  if (/\\(?:sin|cos|tan|ln|log|sqrt|exp)|(?<![a-z\\])e\s*\^/.test(sides.join())) throw new NoWay("המקדמים צריכים להיות פולינומים ב-x. פונקציה כמו sin x צריך קודם לפתוח לטור");
  const s = setting("R", [...sides, ...conditions.flatMap((c) => [c.at, c.value])], ["x", "y", "P", "Q"]);
  if (s.letter && "nta".includes(s.letter)) throw new NoWay(`האות ${s.letter} כבר בשימוש בפתרון (המקדמים הם aₙ). אפשר לכתוב במקומה λ, למשל λ(λ+1)`);
  // the numbers of the equation are quotients of polynomials in x, whose coefficients may hold the letter
  const X = fractions(s.F, "x");
  const inX = (e: El): Frac<El> => ({ n: s.F.isZero(e) ? [] : [e], d: [s.F.one] });
  const letters = { x: { n: [s.F.zero, s.F.one], d: [s.F.one] }, ...Object.fromEntries(Object.entries(s.letters).map(([k, v]) => [k, inX(v)])) };
  let form: Frac<El>[];
  try {
    form = linearForm(X, `${plainMath(sides[0])}-(${plainMath(sides[1])})`, ["Q", "P", "y"], letters);
  } catch (e) {
    if (e instanceof Error && e.message.includes("לא לינארי")) throw new NoWay("המשוואה לא לינארית, ולכן אי אפשר להשוות מקדמים");
    throw e;
  }
  if (!X.isZero(form[3])) throw new NoWay("הפתרון בטור הוא כאן למשוואה הומוגנית: באגף ימין צריך להיות 0");
  // without denominators, and without what is common to the three
  const bottom = form.slice(0, 3).reduce<Poly<El>>((l, f) => polyMul(s.F, l, polyDivide(s.F, f.d, polyGcd(s.F, l, f.d))[0]), [s.F.one]);
  let list = form.slice(0, 3).map((f) => polyDivide(s.F, polyMul(s.F, f.n, bottom), f.d)[0]);
  const common = list.reduce<Poly<El>>((g, p) => polyGcd(s.F, g, p), []);
  list = list.map((p) => polyDivide(s.F, p, common)[0]);
  const rational = (c: El): Rat | null => (s.letter ? ((c as Frac<Rat>).n.length < 2 && (c as Frac<Rat>).d.length < 2 ? ((c as Frac<Rat>).n[0] ?? Q.zero) : null) : c);
  if (list.flat().some((c) => s.letter && (c as Frac<Rat>).d.length > 1)) throw new NoWay(`האות ${s.letter} יכולה להופיע רק במונה של המקדמים`);
  // whole numbers
  const by = Q.content!(list.flat().flatMap((c) => inLetter(s, c)).filter((c) => c.n));
  list = list.map((p) => polyScale(s.F, p, s.letter ? { n: [by], d: [Q.one] } : by));
  const A = list[0].map(rational);
  if (A.some((c) => c === null)) throw new NoWay(`האות ${s.letter} יכולה להופיע רק ליד y ו-y'`);
  if (toNumber(A[A.length - 1]!) < 0 && toNumber(A.find((c) => c!.n)!) < 0) list = list.map((p) => polyScale(s.F, p, s.F.neg(s.F.one)));
  const values: [El | null, El | null] = [null, null];
  let at: Rat | null = null;
  for (const { order, at: x, value } of conditions) {
    const here = readPoint(x);
    if (at && !Q.isZero(Q.add(at, Q.neg(here)))) throw new Error("שני תנאי ההתחלה צריכים להיות באותה נקודה, כי סביבה מפתחים את הטור");
    if (values[order] !== null) throw new Error("יש שני תנאים על אותה פונקציה. צריך אחד על y ואחד על y'");
    at = here;
    values[order] = s.read(value);
  }
  return { s, source, A: list[0].map((c) => rational(c)!), B: list[1], C: list[2], at, values };
}
/** A coefficient as a polynomial in the letter. */
const inLetter = (s: Setting, c: El): Poly<Rat> => (s.letter ? (c as Frac<Rat>).n : [c as Rat]);
/** Which way opens for an equation from the board. null: a series is as good as the regular way, or nothing fits. */
export function odeKind(latex: string): "first" | "second" | "series" | null {
  const tried = <T>(read: (latex: string) => T) => { try { return read(latex); } catch { return null; } };
  const [e, series] = [tried(readOde), tried(readSeriesOde)];
  return !e === !series ? null : !e ? "series" : e.order === 1 ? "first" : "second";
}
export const readPoint = (text: string): Rat => {
  try {
    return readValue(Q, text);
  } catch {
    throw new Error(`הנקודה שסביבה מפתחים צריכה להיות מספר או שבר, ולא "${text.trim()}"`);
  }
};

/** 2-λ and not -λ+2, -(n+1) and not -n-1. */
function positive(t: string): string {
  if (!t.startsWith("-") || !compound(t)) return t;
  const terms: string[] = [];
  let depth = 0;
  for (const ch of t) {
    if ("{(".includes(ch)) depth++;
    else if ("})".includes(ch)) depth--;
    if (!terms.length || (!depth && "+-".includes(ch))) terms.push(ch);
    else terms[terms.length - 1] += ch;
  }
  const plus = terms.findIndex((x) => x.startsWith("+"));
  if (plus < 0) return `-\\left(${terms.map((x) => x.slice(1)).join("+")}\\right)`;
  return terms[plus].slice(1) + terms.filter((_, i) => i !== plus).join("");
}
/** The same formula, however it is spaced and bracketed. */
const plain = (t: string) => t.replace(/\\left|\\right|[\s{}]/g, "");
/** n+2, n, n−1 */
const shifted = (k: number) => `n${k ? (k > 0 ? "+" : "") + k : ""}`;
const power = (v: string, k: number | string) => (k === 0 ? "" : k === 1 ? v : `${v}^{${k}}`);

interface Known { tex: string; value: (k: number) => number }
/** The product of αj + β for j = 1…k. null: a factor is zero, and the series ends. */
function product(alpha: Rat, beta: Rat): Known | null {
  const at = (j: number) => Q.add(Q.mul(alpha, rat(BigInt(j))), beta);
  const root = Q.isZero(alpha) ? 0 : toNumber(div(Q, Q.neg(beta), alpha));
  if (root >= 1 && Number.isInteger(root)) return null;
  const value = (k: number) => Array.from({ length: k }, (_, j) => toNumber(at(j + 1))).reduce((a, b) => a * b, 1);
  if (Q.isZero(alpha)) return { tex: powerOf(beta), value };
  if (Q.isZero(beta)) return { tex: `${powerOf(alpha)}${powerOf(alpha) ? "\\," : ""}k!`, value };
  const last = combination(Q, [alpha, beta], ["k", ""]);
  const factor = (t: string) => (/^\d+$/.test(t) ? t : `\\left(${t}\\right)`);
  return { tex: `${[1, 2].map((j) => factor(Q.tex(at(j)))).join("\\cdot ")}\\cdots \\left(${last}\\right)`, value };
}
const powerOf = (c: Rat) => (toNumber(c) === 1 ? "" : /^\d+$/.test(Q.tex(c)) ? `${Q.tex(c)}^{k}` : `\\left(${Q.tex(c)}\\right)^{k}`);

export interface SeriesSolution {
  steps: Step[];
  verified: boolean;
  /** Partial sums for a graph: y₁, y₂ and the solution of the conditions. Empty when there is a letter. */
  curves: string[];
}

/** The value that stands for the letter in the numeric check. */
const SAMPLE = rat(17n, 10n);
const TERMS = 60;

export function solveSeriesOde(e: SeriesOde, around: Rat): SeriesSolution {
  const { s } = e;
  const F = s.F;
  const x0 = e.at ?? around;
  const lift = (r: Rat): El => (s.letter ? { n: r.n ? [r] : [], d: [Q.one] } : r);
  const num = (r: number): El => F.int(BigInt(r));
  const zero = Q.isZero(x0);
  const T = zero ? "x" : "t";
  /** The variable in the answer. */
  const shift = zero ? "" : toNumber(x0) > 0 ? `-${Q.tex(x0)}` : `+${Q.tex(Q.neg(x0))}`;
  const V = zero ? "x" : `\\left(x${shift}\\right)`;
  const A = polyShift(Q, e.A, x0);
  const [B, C] = [e.B, e.C].map((p) => polyShift(F, p, lift(x0)));
  const X0 = Q.tex(x0);
  const polyTex = (p: Poly<El>, v = T) => positive(fractions(F, v).tex({ n: p, d: [F.one] }));
  const tex = (c: El) => positive(F.tex(c, true)).replace(/\\frac\{(-[^{}]*\+[^{}]*)\}/g, (_, top: string) => `\\frac{${positive(top)}}`);
  const steps: Step[] = [];
  const say = (latex: string, why?: string) => steps.push({ latex, ...(why ? { why } : {}) });
  const tell = (text: string) => steps.push({ text });
  const line = (a: Poly<El>, b: Poly<El>, c: Poly<El>, v: string) => `${joinTerms([times1(polyTex(a, v), "y''"), ...(b.length ? [times1(polyTex(b, v), "y'")] : []), ...(c.length ? [times1(polyTex(c, v), "y")] : [])])} = 0`;

  say(e.source, "המשוואה");
  const Ax = e.A.map(lift);
  if (plain(line(Ax, e.B, e.C, "x")) !== plain(e.source)) say(line(Ax, e.B, e.C, "x"), "כותבים עם מקדמים שהם פולינומים, בלי מכנים ובלי גורם משותף");
  if (!A.length || Q.isZero(A[0])) throw new NoWay(`בנקודה x = ${toNumber(x0)} המקדם של y'' מתאפס, ולכן זו נקודה סינגולרית. הכלי מפתח רק סביב נקודה רגילה: כדאי לבחור נקודה אחרת`);

  // the nearest zero of A, also a complex one
  const distances = (p: Poly<Rat>) => { const { roots, rest } = rootsOf(Q, p); return [...roots.map((r) => Math.abs(toNumber(r))), ...(rest.length > 1 ? numericRoots(rest.map((c) => [toNumber(c), 0])).map(([a, b]) => Math.hypot(a, b)) : [])]; };
  const radius = A.length > 1 ? Math.min(...distances(A)) : Infinity;
  const R = nice(radius);
  tell(radius === Infinity
    ? `המקדם של $y''$ הוא מספר, ולכן $x_0=${X0}$ היא **נקודה רגילה**. אין נקודות סינגולריות, ולכן הטור יתכנס לכל $x$.`
    : `ב-$x_0=${X0}$ המקדם של $y''$ שונה מאפס, ולכן זו **נקודה רגילה**. הוא מתאפס כאשר $${polyTex(Ax, "x")}=0$${A.length > 2 ? " (גם במרוכבים)" : ""}, והמרחק מ-$x_0$ עד השורש הקרוב הוא $${R.exact ? "" : "\\approx "}${R.latex}$. לכן הטור מתכנס לפחות עבור $|x${shift}|<${R.latex}$.`);
  const AF = A.map(lift);
  if (!zero) say(line(AF, B, C, "t"), `מציבים $t=x${shift}$, כדי לעבוד עם חזקות של $t$`);
  say(`y=\\sum_{n=0}^{\\infty}a_n${T}^{n},\\qquad y'=\\sum_{n=1}^{\\infty}n\\,a_n${T}^{n-1},\\qquad y''=\\sum_{n=2}^{\\infty}n(n-1)a_n${T}^{n-2}`, "מחפשים פתרון שהוא טור חזקות, וגוזרים איבר איבר");

  // every power of every coefficient gives a sum of its own
  const parts = [{ p: AF, o: 2 }, { p: B, o: 1 }, { p: C, o: 0 }].flatMap(({ p, o }) => p.flatMap((k, j) => (F.isZero(k) ? [] : [{ k, j, o }])));
  const sum = (from: number, body: string) => `\\sum_{n=${from}}^{\\infty}${body}`;
  say(`${joinTerms(parts.map(({ k, j, o }) => times1(F.tex(k), sum(o, `${["", "n\\,", "n(n-1)"][o]}a_n${T}^{${shifted(j - o)}}`))))}=0`, "מציבים במשוואה, ומכניסים כל חזקה לתוך הסכום שלה");
  const falling = (m: number, o: number) => (o === 2 ? `(${shifted(m)})(${shifted(m - 1)})`.replace("(n)", "n") : o === 1 ? (m ? `(${shifted(m)})` : "n\\,") : "");
  if (parts.some(({ j, o }) => j !== o)) say(`${joinTerms(parts.map(({ k, j, o }) => times1(F.tex(k), sum(Math.max(0, j - o), `${falling(o - j, o)}a_{${shifted(o - j)}}${T}^{n}`))))}=0`, `מזיזים את האינדקס, כך שבכל הסכומים תהיה $${T}^{n}$`);

  // K[s](n): what multiplies a_{n+s} in the coefficient of tⁿ
  const K = new Map<number, Poly<El>>();
  for (const { k, j, o } of parts) {
    const m = o - j;
    const factors: Poly<El>[] = Array.from({ length: o }, (_, i) => [num(m - i), F.one]);
    K.set(m, polyAdd(F, K.get(m) ?? [], factors.reduce<Poly<El>>((p, f) => polyMul(F, p, f), [k])));
  }
  const back = [...K.keys()].filter((m) => m < 2 && K.get(m)!.length).sort((a, b) => b - a);
  const least = Math.min(1, ...back);
  /** What the recurrence divides by, besides (n+1)(n+2). */
  const lead = A[0];
  /** −K[s](n) over what is left of lead·(n+1)(n+2) when only one term is there. */
  const reduced = (() => {
    if (back.length !== 1) return null;
    let top = polyScale(F, K.get(back[0])!, F.neg(F.one));
    const left = [1, 2].filter((r) => { const [q, rest] = polyDivide(F, top, [num(r), F.one]); if (rest.length) return true; top = q; return false; });
    const inside = Q.content!([...top.flatMap((c) => inLetter(s, c)).filter((c) => c.n), lead]);
    const sign = lead.n < 0n ? Q.neg(inside) : inside;
    return { top: polyScale(F, top, lift(sign)), left, d: Q.mul(lead, sign) };
  })();
  const topTex = (p: Poly<El>) => positive(fractions(F, "n").tex({ n: p, d: [F.one] }, !s.letter));
  const over = (d: Rat, left: readonly number[]) => { const c = Q.tex(d); return c === "1" && left.length === 1 ? `n+${left[0]}` : `${c === "1" && left.length ? "" : c}${left.map((r) => `(n+${r})`).join("")}`; };
  const ratio = (p: Poly<El>, d: Rat, left: readonly number[]) => { const [t, b] = [topTex(p), over(d, left)]; return b === "1" ? t : t.startsWith("-") && !compound(t) ? `-\\frac{${t.slice(1)}}{${b}}` : `\\frac{${t}}{${b}}`; };

  const first = Math.max(0, -least);
  const at = (p: Poly<El>, n: number): El => evaluate(F, p, num(n));
  for (let n = 0; n < first; n++) {
    const terms = [2, ...back].filter((m) => n + m >= 0 && !F.isZero(at(K.get(m)!, n)));
    const left = joinTerms(terms.map((m) => times1(tex(at(K.get(m)!, n)), `a_{${n + m}}`)));
    const solved = combination(F, terms.slice(1).map((m) => F.neg(div(F, at(K.get(m)!, n), at(K.get(2)!, n)))), terms.slice(1).map((m) => `a_{${n + m}}`));
    say(`${left}=0\\ \\Rightarrow\\ a_{${n + 2}}=${solved}`, `המקדם של $${T}^{${n}}$ (${terms.length < back.length + 1 ? "לא כל הסכומים מתחילים כאן" : "כמו בהמשך"})`);
  }
  say(`${joinTerms([times1(Q.tex(lead), "(n+2)(n+1)a_{n+2}"), ...back.map((m) => times1(topTex(K.get(m)!), `a_{${shifted(m)}}`))])}=0`, `המקדם של $${T}^{n}$ צריך להיות אפס לכל $n\\ge ${first}$`);
  const rule = reduced ? times1(ratio(reduced.top, reduced.d, reduced.left), `a_{${shifted(back[0])}}`) : back.length ? `\\frac{${joinTerms(back.map((m) => times1(topTex(polyScale(F, K.get(m)!, lift(rat(lead.n < 0n ? 1n : -1n)))), `a_{${shifted(m)}}`)))}}{${over(rat(lead.n < 0n ? -lead.n : lead.n, lead.d), [1, 2])}}` : "0";
  say(`a_{n+2}=${rule},\\qquad n\\ge ${first}`, "מבודדים. זה **כלל הנסיגה**");

  // every coefficient as u·a₀ + v·a₁
  const u: El[] = [F.one, F.zero];
  const v: El[] = [F.zero, F.one];
  const grow = (upTo: number) => { for (let n = u.length - 2; n + 2 <= upTo; n++) for (const list of [u, v]) list.push(F.mul(back.reduce((t, m) => (n + m < 0 ? t : F.add(t, F.mul(at(K.get(m)!, n), list[n + m]))), F.zero), F.neg(F.inv(at(K.get(2)!, n))))); };
  const depth = 2 - least;
  /** From here on everything is zero. */
  const ends = (list: readonly El[]) => { for (let i = 0; i + depth <= list.length; i++) if (list.slice(i, i + depth).every((c) => F.isZero(c)) && i + depth > 2) return i; return Infinity; };
  let last = 2;
  for (grow(last); last < 12 && ![u, v].every((l) => l.filter((c) => !F.isZero(c)).length >= 4 || ends(l) < Infinity); grow(last)) last++;
  // a polynomial is written whole, also when it is longer than what is shown of a series
  grow(s.letter ? last + depth : 20);
  last = Math.max(last, ...[u, v].map(ends).filter(Number.isFinite).map((i) => i - 1));
  const write = (n: number) => joinTerms([[u[n], "a_0"], [v[n], "a_1"]].flatMap(([c, name]) => (F.isZero(c) ? [] : [times1(tex(c), name as string)])));
  const rows = Array.from({ length: Math.max(0, last - 1 - first) }, (_, i) => first + i).map((n) => {
    const used = back.filter((m) => n + m >= 0);
    const direct = joinTerms(used.flatMap((m) => { const c = F.neg(div(F, at(K.get(m)!, n), at(K.get(2)!, n))); return F.isZero(c) ? [] : [times1(tex(c), `a_{${n + m}}`)]; }));
    const end = write(n + 2);
    return `$n=${n}$: $a_{${n + 2}}=${direct}${plain(direct) === plain(end) ? "" : `=${end}`}$`;
  });
  if (rows.length) tell(`מציבים, ומבטאים הכול בעזרת $a_0$ ו-$a_1$:\n${rows.join("\n")}`);

  const partial = (list: readonly El[]) => `${joinTerms(list.slice(0, last + 1).flatMap((c, k) => (F.isZero(c) ? [] : [times1(tex(c), power(V, k)) || "1"])))}${ends(list) < Infinity ? "" : "+\\cdots"}`;
  const curves = [partial(u), partial(v)];
  say(`y=a_0y_1+a_1y_2`, "$a_0$ ו-$a_1$ חופשיים, והם שני הקבועים של הפתרון הכללי");
  say(`y_1=${curves[0]}`, `$a_0=1,\\ a_1=0$${ends(u) < Infinity ? ". הטור נגמר, וזה פולינום" : ""}`);
  say(`y_2=${curves[1]}`, `$a_0=0,\\ a_1=1$${ends(v) < Infinity ? ". הטור נגמר, וזה פולינום" : ""}`);

  // the general term, when each coefficient comes from one other
  if (reduced && !s.letter) {
    const d = 2 - back[0];
    for (const [i, list] of [u, v].entries()) {
      if (ends(list) < Infinity || list.some((c, k) => k % d !== i % d && !F.isZero(c))) continue;
      const known = generalTerm(reduced as { top: Poly<Rat>; left: number[]; d: Rat }, d, i);
      if (!known) continue;
      grow(d * 4 + i);
      if (![1, 2, 3, 4].every((k) => Math.abs(known.value(k) - toNumber(list[d * k + i] as Rat)) < 1e-12 * (1 + Math.abs(known.value(k))))) continue;
      const exponent = `${d}k${i ? `+${i}` : ""}`;
      say(`y_${i + 1}=\\sum_{k=0}^{\\infty}${known.tex}${V}^{${exponent}}${known.name ? `=${known.name(V)}` : ""}`, `האיבר הכללי: קופצים ב-$${d}$ בכל צעד, ומכפילים את כל המקדמים בדרך`);
    }
  }
  const special = polynomials(e, reduced?.top ?? null, back[0], K, V);
  if (special) tell(special);

  if (e.values.some((c) => c !== null)) {
    const [a0, a1] = e.values;
    const given = [a0 === null ? "" : `a_0=y(${X0})=${tex(a0)}`, a1 === null ? "" : `a_1=y'(${X0})=${tex(a1)}`].filter(Boolean).join(",\\qquad ");
    say(given, "תנאי ההתחלה נותנים ישר את שני המקדמים הראשונים");
    if (a0 !== null && a1 !== null) {
      curves.push(partial(u.map((c, k) => F.add(F.mul(c, a0), F.mul(v[k], a1)))));
      say(`y=${curves[2]}`, "הפתרון שמקיים את התנאים");
    } else tell("כדי לקבוע גם את המקדם השני צריך תנאי נוסף, על $y$ או על $y'$ באותה נקודה.");
  }
  return { steps, curves: s.letter ? [] : curves.map((c) => c.replace("+\\cdots", "")), verified: checked([AF, B, C], s, coefficients(K, back, s), radius) };
}

/** The closed form of a coefficient that comes only from the one d places before it. i: 0 for y₁ and 1 for y₂. */
function generalTerm({ top, left, d: number }: { top: Poly<Rat>; left: number[]; d: Rat }, d: number, i: number): (Known & { name?: (v: string) => string }) | null {
  // n = dj + i − 2, for j = 1…k
  const step = (alpha: Rat, beta: Rat) => product(Q.mul(alpha, rat(BigInt(d))), Q.add(beta, Q.mul(alpha, rat(BigInt(i - 2)))));
  const { roots } = rootsOf(Q, top);
  if (roots.length !== top.length - 1) return null;
  const lead = top[top.length - 1];
  const tops = roots.map((r) => step(Q.one, Q.neg(r)));
  const bottoms = left.map((r) => step(Q.one, rat(BigInt(r))));
  if ([...tops, ...bottoms].some((x) => !x)) return null;
  const c = div(Q, lead, number);
  const k = product(Q.zero, c)!;
  const value = (n: number) => (k.value(n) * tops.reduce((p, x) => p * x!.value(n), 1)) / bottoms.reduce((p, x) => p * x!.value(n), 1);
  const [above, below] = [rat(c.n < 0n ? -c.n : c.n), rat(c.d)];
  const minus = c.n < 0n ? "(-1)^{k}" : "";
  // (n+1)(n+2) in steps of 2 is a factorial
  const factorial = d === 2 && left.length === 2;
  const under = [powerOf(below), ...(factorial ? [i ? "(2k+1)!" : "(2k)!"] : bottoms.map((x) => x!.tex))].filter(Boolean).join("\\,");
  const upper = [minus, powerOf(above), ...tops.map((x) => x!.tex)].filter(Boolean).join("\\,") || "1";
  const tex = under ? `\\frac{${upper}}{${under}}` : upper === "1" ? "" : upper;
  if (tops.length) return { tex, value };
  if (factorial) {
    const w = nice(Math.sqrt(Math.abs(toNumber(c))));
    if (!w.exact) return { tex, value };
    const fn = c.n < 0n ? ["\\cos", "\\sin"][i] : ["\\cosh", "\\sinh"][i];
    return { tex, value, name: (v) => (w.latex === "1" ? `${fn}${v === "x" ? " x" : v}` : `${i ? `\\frac{1}{${w.latex}}` : ""}${fn}\\left(${w.latex}${v}\\right)`) };
  }
  // Σ cᵏ v^{dk} / (dᵏ k!) = e^{c v^d / d}
  if (i === 0 && left.length === 1 && left[0] === 2) return { tex, value, name: (v) => { const q = div(Q, c, rat(BigInt(d))); const [a, b] = [q.n < 0n ? -q.n : q.n, q.d]; const p = `${a === 1n ? "" : a}${power(v, d)}`; return `e^{${q.n < 0n ? "-" : ""}${b === 1n ? p : `\\frac{${p}}{${b}}`}}`; } };
  return { tex, value };
}

/** The values of the letter that stop one of the series, such as λ = 2n in Hermite's equation, with the first polynomials. */
function polynomials(e: SeriesOde, top: Poly<El> | null, back: number, K: Map<number, Poly<El>>, V: string): string | null {
  const { letter } = e.s;
  if (!top || !letter || back !== 0) return null;
  // the numerator is linear in the letter, and what multiplies it has no n
  const list = top as Poly<Frac<Rat>>;
  if (list.some((c, k) => c.n.length > (k ? 1 : 2)) || list[0]?.n.length !== 2 || list.length < 2) return null;
  const slope = list[0].n[1];
  const value = list.map((c) => Q.neg(div(Q, c.n[0] ?? Q.zero, slope)));
  const name = fractions(Q, "n").tex({ n: value, d: [Q.one] }, true);
  const examples = Array.from({ length: 5 }, (_, n) => {
    const l = evaluate(Q, value, rat(BigInt(n)));
    const put = (c: El) => evaluate(Q, (c as Frac<Rat>).n, l);
    const c: Rat[] = Array.from({ length: n % 2 }, () => Q.zero);
    c.push(Q.one);
    for (let m = c.length + 1; m <= n; m += 2) c.push(Q.zero, Q.neg(div(Q, Q.mul(evaluate(Q, K.get(0)!.map(put), rat(BigInt(m - 2))), c[m - 2]), evaluate(Q, K.get(2)!.map(put), rat(BigInt(m - 2))))));
    return `- $${letter}=${Q.tex(l)}$: $${joinTerms(c.flatMap((k, p) => (Q.isZero(k) ? [] : [times1(Q.tex(k), power(V, p)) || "1"])))}$`;
  });
  return `**מתי הפתרון הוא פולינום?** כשהמונה של כלל הנסיגה מתאפס, כלומר $${letter}=${name}$ עבור $n=0,1,2,\\dots$. אז הטור של אותה זוגיות נגמר ב-$${power(V, "n")}$:\n${examples.join("\n")}`;
}

/** The numbers of the check, with a value in place of the letter. */
const numbers = (s: Setting, p: Poly<El>) => p.map((c) => toNumber(evaluate(Q, inLetter(s, c), SAMPLE)));
function coefficients(K: Map<number, Poly<El>>, back: readonly number[], s: Setting): [number[], number[]] {
  const at = (p: number[], n: number) => p.reduceRight((t, c) => t * n + c, 0);
  const k = new Map([...K].map(([m, p]) => [m, numbers(s, p)]));
  return ([[1, 0], [0, 1]] as [number, number][]).map((start) => {
    const out: number[] = [...start];
    for (let n = 0; out.length <= TERMS; n++) out.push(-back.reduce((t, m) => (n + m < 0 ? t : t + at(k.get(m)!, n) * out[n + m]), 0) / at(k.get(2)!, n));
    return out;
  }) as [number[], number[]];
}
/** The series against a numeric solution of the equation itself. */
function checked([A, B, C]: Poly<El>[], s: Setting, series: readonly number[][], radius: number): boolean {
  const [a, b, c] = [A, B, C].map((p) => { const list = numbers(s, p); return (t: number) => list.reduceRight((v, x) => v * t + x, 0); });
  const end = Math.min(0.8, radius / 3);
  const f = (t: number, y: number, z: number) => -(b(t) * z + c(t) * y) / a(t);
  return series.every((list, i) => [end, -end].every((to) => {
    const steps = 400;
    const h = to / steps;
    let [y, z] = [1 - i, i];
    for (let k = 0; k < steps; k++) {
      const t = k * h;
      const [k1, l1] = [z, f(t, y, z)];
      const [k2, l2] = [z + (h / 2) * l1, f(t + h / 2, y + (h / 2) * k1, z + (h / 2) * l1)];
      const [k3, l3] = [z + (h / 2) * l2, f(t + h / 2, y + (h / 2) * k2, z + (h / 2) * l2)];
      const [k4, l4] = [z + h * l3, f(t + h, y + h * k3, z + h * l3)];
      [y, z] = [y + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4), z + (h / 6) * (l1 + 2 * l2 + 2 * l3 + l4)];
    }
    return Math.abs(list.reduceRight((v, x) => v * to + x, 0) - y) < 1e-7 * (1 + Math.abs(y));
  }));
}
