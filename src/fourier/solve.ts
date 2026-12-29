import { quad } from "../analysis/quadrature";
import { evaluate } from "../investigate/expr";
import { Q, type Rat } from "../linalg/field";
import { close, isSumTex, Notes, NoWay, type Solved } from "../steps/common";
import * as C from "./coef";
import type { Coef, Den } from "./coef";
import * as N from "./num";
import type { Num } from "./num";
import { functionTex, rightHalf, squared, type Piece, type Problem } from "./read";

export interface Answer extends Solved { question: string }
/** The coefficients: a₀, the formulas in n, and the values where the formula doesn't hold. */
export interface Series { p: Problem; a0: Num; a: Coef; b: Coef; special: { n: number; a: Num; b: Num }[] }
type Fn = "cos" | "sin";
const r = String.raw;
const TWO = N.r0(2);
const HALF = N.r0(1, 2);
const num1 = N.int(1);

/** ∫ over the pieces with numbers, one piece at a time. */
export const numeric = (pieces: readonly Piece[], g: (x: number, y: number) => number) => pieces.reduce((s, q) => s + quad((x) => g(x, evaluate(q.f, { x })), N.value(q.from), N.value(q.to)), 0);
const omega = (p: Problem) => Math.PI / N.value(p.L);
const measured = (p: Problem, fn: Fn, n: number) => numeric(p.pieces, (x, y) => y * (fn === "cos" ? Math.cos : Math.sin)(n * omega(p) * x)) / N.value(p.L);

/** What is integrated, and over which part: a symmetry leaves half of the period. */
function setting(p: Problem, fn: Fn) {
  const zero = p.parity === (fn === "cos" ? "odd" : "even");
  const half = p.parity !== "";
  return { zero, half, pieces: half ? rightHalf(p) : p.pieces, front: N.mul(half ? N.int(2) : num1, N.inverse(p.L)!) };
}
/** A coefficient that was calculated by numbers, for an n where the formula doesn't hold. */
export function recognised(v: number, n: number): Num {
  const out = N.recognise(Math.abs(v) < 1e-9 ? 0 : v);
  if (!out) throw new NoWay(`את המקדם של n = ${n} הכלי לא הצליח לכתוב במדויק`);
  return out;
}
export function seriesOf(p: Problem): Series {
  const one = (fn: Fn): Coef => { const s = setting(p, fn); return s.zero ? [] : C.scale(C.integral(s.pieces, p.L, fn), s.front); };
  const s0 = setting(p, "cos");
  const a0 = s0.zero ? N.ZERO : N.mul(s0.front, C.area(s0.pieces));
  const special = C.specials(p.pieces, p.L).map((n) => {
    const get = (fn: Fn) => recognised(measured(p, fn, n), n);
    return { n, a: get("cos"), b: get("sin") };
  });
  return { p, a0, a: one("cos"), b: one("sin"), special };
}
const own = (s: Series, n: number) => s.special.find((x) => x.n === n);
export const valueOf = (s: Series, fn: Fn, n: number) => { const o = own(s, n); return o ? N.value(fn === "cos" ? o.a : o.b) : C.coefAt(fn === "cos" ? s.a : s.b, n); };
/** The sum of the first N terms. */
export function partial(s: Series, upTo: number): (x: number) => number {
  const w = omega(s.p);
  const list = Array.from({ length: upTo }, (_, i) => [valueOf(s, "cos", i + 1), valueOf(s, "sin", i + 1)]);
  const start = N.value(s.a0) / 2;
  return (x) => list.reduce((sum, [a, b], i) => sum + a * Math.cos((i + 1) * w * x) + b * Math.sin((i + 1) * w * x), start);
}
function checked(s: Series): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(b));
  return near(N.value(s.a0), measured(s.p, "cos", 0)) && [1, 2, 3, 4, 5, 6, 7].every((n) => near(valueOf(s, "cos", n), measured(s.p, "cos", n)) && near(valueOf(s, "sin", n), measured(s.p, "sin", n)));
}

// ---------- the integrals, as they are written ----------

export const sumTex = (list: readonly string[]) => list.filter(Boolean).reduce((s, x) => (s ? `${s}${x.startsWith("-") ? "" : "+"}${x}` : x), "") || "0";
/** A number before a letter: πx and not the unknown command \\pix. */
const before = (number: string, letter: string) => `${number}${/\\[a-z]+$/.test(number) && /^[a-z]/.test(letter) ? " " : ""}${letter}`;
/** A polynomial by its coefficients, beginning with a positive term. */
function polyTex(p: readonly Num[]): { tex: string; sum: boolean } {
  const list = p.map((c, k) => {
    if (N.isZero(c)) return "";
    const x = k === 0 ? "" : k === 1 ? "x" : `x^{${k}}`;
    const s = N.latex(c);
    if (!x) return s;
    return s === "1" ? x : s === "-1" ? `-${x}` : before(c.length > 1 ? `\\left(${s}\\right)` : s, x);
  }).reverse().filter(Boolean);
  const i = list.findIndex((t) => !t.startsWith("-"));
  if (i > 0) list.unshift(...list.splice(i, 1));
  return { tex: sumTex(list), sum: list.length > 1 };
}
/** c·wave/ωʲ, for example sin nx/n or 4cos(nπx/2)/(n²π²). */
function overOmega(L: Num, j: number, wave: Fn, sign: number, front = ""): string {
  const [{ q, p }] = N.pow(N.mul(L, N.mono(Q.one, -1)), j);
  const low = `${q.d === 1n ? "" : q.d}${p < 0 ? (p === -1 ? "\\pi " : `\\pi^{${-p}}`) : ""}${C.nPower(j)}`;
  const top = `${q.n === 1n ? "" : q.n}${p > 0 ? (p === 1 ? "\\pi " : `\\pi^{${p}}`) : ""}`;
  return `${sign < 0 ? "-" : ""}${front}\\frac{${top}${C.waveTex(wave, L)}}{${low}}`;
}
/** The antiderivative of f(x)·fn(nπx/L) on one piece, and the way it is found. */
function antiderivative(piece: Piece, L: Num, fn: Fn): { tex: string; ways: string[] } {
  const ways: string[] = [];
  const out: string[] = [];
  const poly: Num[] = [];
  for (const t of piece.terms) if (!t.w && !t.a.n) { while (poly.length <= t.k) poly.push(N.ZERO); poly[t.k] = N.add(poly[t.k], t.c); }
  if (poly.length) {
    if (poly.length > 1) ways.push(poly.length > 2 ? `אינטגרציה בחלקים ${poly.length - 1} פעמים: גוזרים את הפולינום עד שהוא נעלם` : "אינטגרציה בחלקים: גוזרים את הפולינום, ומבצעים אינטגרל לגל");
    let d: Num[] = poly;
    for (let j = 0; d.length; j++) {
      const [wave, sign] = fn === "cos" ? ([["sin", 1], ["cos", 1], ["sin", -1], ["cos", -1]] as const)[j % 4] : ([["cos", -1], ["sin", 1], ["cos", 1], ["sin", -1]] as const)[j % 4];
      const { tex, sum } = polyTex(d);
      const minus = !sum && tex.startsWith("-");
      const body = minus ? tex.slice(1) : tex;
      if (tex !== "0") out.push(overOmega(L, j + 1, wave, minus ? -sign : sign, body === "1" ? "" : sum ? `\\left(${body}\\right)` : `${body}\\cdot `));
      d = d.slice(1).map((c, k) => N.times(N.r0(k + 1), c));
    }
  }
  const w = C.omegaTex(L, "n");
  for (const t of piece.terms) {
    const c = N.latex(t.c);
    const front = c === "1" ? "" : c === "-1" ? "-" : t.c.length > 1 ? `\\left(${c}\\right)` : `${c}\\cdot `;
    if (!t.w && t.a.n) {
      const a = N.latex(N.mono(t.a));
      const e = `e^{${a === "1" ? "" : a === "-1" ? "-" : a}x}`;
      const [first, second] = fn === "cos" ? [`${a === "1" ? "" : a === "-1" ? "-" : a}${C.waveTex("cos", L)}`, `+${w}${C.waveTex("sin", L)}`] : [`${a === "1" ? "" : a === "-1" ? "-" : a}${C.waveTex("sin", L)}`, `-${w}${C.waveTex("cos", L)}`];
      const square = N.latex(N.mono(Q.mul(t.a, t.a)));
      ways.push("אינטגרציה בחלקים פעמיים, עד שהאינטגרל חוזר, ובידוד שלו");
      out.push(`${front}\\frac{${e}\\left(${first}${second}\\right)}{${square}+${w.length > 1 ? `\\left(${w}\\right)` : w}^{2}}`);
    }
    if (t.w) {
      const b = N.latex(t.b) === "1" ? "" : N.latex(t.b);
      const wn = w === "n" ? "n" : w;
      const [plus, minus] = [`${b || 1}+${wn}`, `${b || 1}-${wn}`];
      const s = (wave: Fn, u: string) => `\\frac{\\${wave}\\left(\\left(${u}\\right)x\\right)}{2\\left(${u}\\right)}`;
      ways.push(t.w === fn ? (fn === "cos" ? "מכפלה לסכום:$\\ \\cos\\alpha\\cos\\beta=\\frac12\\left[\\cos(\\alpha+\\beta)+\\cos(\\alpha-\\beta)\\right]$" : "מכפלה לסכום:$\\ \\sin\\alpha\\sin\\beta=\\frac12\\left[\\cos(\\alpha-\\beta)-\\cos(\\alpha+\\beta)\\right]$") : "מכפלה לסכום:$\\ \\sin\\alpha\\cos\\beta=\\frac12\\left[\\sin(\\alpha+\\beta)+\\sin(\\alpha-\\beta)\\right]$");
      const body = t.w === "cos" && fn === "cos" ? `${s("sin", plus)}+${s("sin", minus)}` : t.w === "sin" && fn === "sin" ? `${s("sin", minus)}-${s("sin", plus)}` : t.w === "sin" ? `-${s("cos", plus)}-${s("cos", minus)}` : `-${s("cos", plus)}+${s("cos", minus)}`;
      out.push(front ? `${front}\\left(${body}\\right)` : body);
    }
  }
  return { tex: sumTex(out), ways: [...new Set(ways)] };
}
/** The antiderivative of the function itself. */
function plain(piece: Piece): string {
  const poly: Num[] = [];
  const out: string[] = [];
  for (const t of piece.terms) {
    if (!t.w && !t.a.n) { while (poly.length <= t.k + 1) poly.push(N.ZERO); poly[t.k + 1] = N.add(poly[t.k + 1], N.times(N.r0(1, t.k + 1), t.c)); continue; }
    const by = t.w ? N.inverse(t.b)! : N.mono(Q.inv(t.a));
    const c = N.mul(t.w === "sin" ? N.neg(t.c) : t.c, by);
    const s = N.latex(c);
    const front = s === "1" ? "" : s === "-1" ? "-" : c.length > 1 ? `\\left(${s}\\right)` : s;
    const inside = t.w ? N.latex(t.b) : N.latex(N.mono(t.a));
    const arg = before(inside === "1" ? "" : inside === "-1" ? "-" : inside, "x");
    out.push(`${front}${t.w ? `\\${t.w === "sin" ? "cos" : "sin"} ${arg}` : `e^{${arg}}`}`);
  }
  return sumTex([poly.length ? polyTex(poly).tex : "", ...out]);
}
const limits = (q: Piece) => `_{${N.latex(q.from)}}^{${N.latex(q.to)}}`;
const isZeroPiece = (q: Piece) => q.terms.length === 0;
export const frontTex = (c: Num) => { const s = N.latex(c); return s === "1" ? "" : s; };
const inParens = (q: Piece) => { const { tex, sum } = polyLike(q); return sum ? `\\left(${tex}\\right)` : tex; };
function polyLike(q: Piece) {
  if (q.terms.every((t) => !t.w && !t.a.n)) { const p: Num[] = []; for (const t of q.terms) { while (p.length <= t.k) p.push(N.ZERO); p[t.k] = N.add(p[t.k], t.c); } return polyTex(p); }
  const tex = functionTex({ pieces: [q] } as unknown as Problem).replace(/^f\(x\)=/, "").split(",\\quad")[0];
  return { tex, sum: isSumTex(tex) };
}
const several = (list: readonly string[]) => (list.length > 1 ? `\\left(${sumTex(list)}\\right)` : list[0]);

function writeCoef(n: Notes, s: Series, fn: Fn) {
  const { pieces, front } = setting(s.p, fn);
  writeIntegral(n, { name: fn === "cos" ? "a_n" : "b_n", why: fn === "cos" ? "המקדמים של הקוסינוסים" : "המקדמים של הסינוסים", fn, L: s.p.L, pieces, front, coef: fn === "cos" ? s.a : s.b, lone: specialsIn(s) });
}
/** Writes a coefficient: the integral over the pieces, the antiderivative, the limits. `odd`: only odd values of n are used. */
export function writeIntegral(n: Notes, { name, why, fn, L, pieces: all, front, coef, lone, odd = false }: { name: string; why: string; fn: Fn; L: Num; pieces: readonly Piece[]; front: Num; coef: Coef; lone: readonly number[]; odd?: boolean }) {
  const pieces = all.filter((q) => !isZeroPiece(q));
  const f = frontTex(front);
  const integrals = pieces.map((q) => {
    const t = inParens(q);
    const [body, sign] = t.startsWith("-") ? [t.slice(1), "-"] : [t, ""];
    return `${sign}\\int${limits(q)}${body === "1" ? "" : `${body}\\cdot `}${C.waveTex(fn, L)}\\,dx`;
  });
  const start = `${name}=${f}${f && integrals.length === 1 && integrals[0].startsWith("-") ? `\\left(${integrals[0]}\\right)` : several(integrals)}`;
  n.say(why, start);
  const anti = pieces.map((q) => antiderivative(q, L, fn));
  n.say([...new Set(anti.flatMap((a) => a.ways))].join(". ") || "אינטגרל של כל קטע", `${name}=${f}${several(pieces.map((q, i) => `\\left[${anti[i].tex}\\right]${limits(q)}`))}${lone.length ? `,\\quad n\\ne ${lone.join(",")}` : ""}`);
  const waves = coef.some((t) => t.rho.d !== 1n);
  n.say(odd ? "מציבים את הגבולות. כאן n אי-זוגי, ולכן $\\cos\\frac{n\\pi}{2}=0$ ו-$\\cos n\\pi=-1$" : `מציבים את הגבולות: $\\sin n\\pi=0$ ו-$\\cos n\\pi=(-1)^{n}$${waves ? ". ערכים בשבר של $\\pi$ נשארים כמו שהם" : ""}`, `${name}=${C.coefTex(coef)}`);
  const cases = odd ? null : C.casesTex(coef);
  if (cases) n.say(waves ? "לפי השארית של n בחלוקה ל-4" : "לפי הזוגיות של n", `${name}=${cases}`);
}
const specialsIn = (s: Series) => s.special.map((x) => x.n);

// ---------- the series ----------

/** Under the Σ: n = 1, or the first n that isn't written by itself. */
function under(s: Series): string {
  const skip = specialsIn(s);
  let first = 1;
  while (skip.includes(first)) first++;
  const rest = skip.filter((k) => k > first);
  return rest.length ? `\\substack{n=${first}\\\\ n\\ne ${rest.join(",")}}` : `n=${first}`;
}
/** Σ of products. A minus of a single product goes in front. */
export function summed(low: string, parts: readonly string[], high = "\\infty"): string {
  const up = high ? `^{${high}}` : "";
  if (parts.length === 1 && parts[0].startsWith("-")) return `-\\sum_{${low}}${up}${parts[0].slice(1)}`;
  return `\\sum_{${low}}${up}${parts.length > 1 ? `\\left(${sumTex(parts)}\\right)` : parts[0]}`;
}
export const factorTex = (t: string) => (isSumTex(t) ? `\\left(${t}\\right)` : t);
/** The same series with n = 2k or n = 2k − 1, when only these are left. */
function halved(s: Series): string | null {
  const used = ([["cos", s.a], ["sin", s.b]] as const).filter(([, c]) => c.length);
  if (used.length !== 1 || s.special.some((x) => !N.isZero(x.a) || !N.isZero(x.b))) return null;
  const [[fn, c]] = used;
  const all = C.residues(c);
  if (!all || all.mod !== 2) return null;
  const at = all.values.findIndex((v) => !N.isZero(v));
  if (!N.isZero(all.values[1 - at])) return null;
  const name = at ? "2k-1" : "2k";
  const t = C.coefTex([{ num: all.values[at], n: all.n, den: all.den, fn: "cos", rho: Q.zero }]).replace(/n(\^\{\d+\})?/g, (_, e: string) => (e ? `\\left(${name}\\right)${e}` : at ? "\\left(2k-1\\right)" : "\\cdot 2k")).replace(/\{\\left\(2k-1\\right\)\}/g, "{2k-1}");
  const half = N.times(HALF, s.a0);
  return sumTex([N.isZero(half) ? "" : N.latex(half), summed("k=1", [`${t}${C.waveTex(fn, s.p.L, at ? "\\left(2k-1\\right)" : "2k")}`])]);
}
/** The sum with its coefficients, from n = 1. */
function generalTex(s: Series): string {
  const parts = ([["cos", s.a], ["sin", s.b]] as const).filter(([, c]) => c.length).map(([fn, c]) => {
    return `${factorTex(C.coefTex(c))}${C.waveTex(fn, s.p.L)}`;
  });
  const own = s.special.flatMap((x) => [[x.a, "cos"], [x.b, "sin"]] as const).map(([c, fn], i) => (N.isZero(c) ? "" : signed(c, `\\${fn} ${angle(s.p.L, s.special[Math.floor(i / 2)].n)}`)));
  const half = N.times(HALF, s.a0);
  return sumTex([N.isZero(half) ? "" : N.latex(half), ...own, parts.length ? summed(under(s), parts) : ""]);
}
const angle = C.anglesTex;
export const signed = (c: Num, what: string) => { const t = N.latex(c); return t === "1" ? what : t === "-1" ? `-${what}` : before(c.length > 1 ? `\\left(${t}\\right)` : t, what); };
/** The first terms, one by one. */
function firstTerms(s: Series, count = 4): string | null {
  const half = N.times(HALF, s.a0);
  const out = N.isZero(half) ? [] : [N.latex(half)];
  let n = 1;
  let found = 0;
  for (; n <= 14 && found < count; n++) for (const fn of ["cos", "sin"] as const) {
    const o = own(s, n);
    const c = o ? (fn === "cos" ? o.a : o.b) : C.exactAt(fn === "cos" ? s.a : s.b, n);
    if (!c) return null;
    if (N.isZero(c)) continue;
    out.push(signed(c, `\\${fn} ${angle(s.p.L, n)}`));
    found++;
  }
  return found < count ? sumTex(out) : `${sumTex(out)}+\\cdots`;
}
/** The points of a jump, with the values on both sides. */
export function jumps(p: Problem): { x: Num; left: Num; right: Num }[] {
  return p.pieces.map((q, i) => {
    const before = p.pieces[(i || p.pieces.length) - 1];
    return { x: i ? q.from : p.pieces[p.pieces.length - 1].to, left: C.valueAt(before, before.to), right: C.valueAt(q, q.from) };
  }).filter((j) => !N.same(j.left, j.right));
}
const question = (p: Problem, ask: string) => `נתונה הפונקציה $${functionTex(p)}$, והיא נמשכת במחזור $${N.latex(N.times(TWO, p.L))}$. ${ask}`;

/** a₀, aₙ and bₙ. Returns the notes, so that the other questions can go on from here. */
function coefficients(n: Notes, s: Series) {
  const { p } = s;
  const L = N.latex(p.L);
  const from = N.latex(p.pieces[0].from);
  const to = N.latex(p.pieces[p.pieces.length - 1].to);
  const w = C.waveTex;
  const one = frontTex(N.inverse(p.L)!);
  n.say(`המחזור הוא $2L=${N.latex(N.times(TWO, p.L))}$, ולכן $L=${L}$`, r`f(x)\sim\frac{a_0}{2}+\sum_{n=1}^{\infty}\left(a_n${w("cos", p.L)}+b_n${w("sin", p.L)}\right)`);
  if (p.parity) {
    const even = p.parity === "even";
    n.tell(even ? "הפונקציה זוגית, $f(-x)=f(x)$. לכן $b_n=0$ לכל $n$, ובמקדמים של הקוסינוסים מספיק לחשב על חצי מחזור ולהכפיל ב-2." : "הפונקציה אי-זוגית, $f(-x)=-f(x)$. לכן $a_0=a_n=0$ לכל $n$, ובמקדמים של הסינוסים מספיק לחשב על חצי מחזור ולהכפיל ב-2.");
    const f = frontTex(setting(p, "cos").front);
    n.aside("הנוסחאות", even ? `a_n=${f}\\int_0^{${L}}f(x)${w("cos", p.L)}\\,dx` : `b_n=${f}\\int_0^{${L}}f(x)${w("sin", p.L)}\\,dx`);
  } else n.aside("הנוסחאות", `a_n=${one}\\int_{${from}}^{${to}}f(x)${w("cos", p.L)}\\,dx,\\qquad b_n=${one}\\int_{${from}}^{${to}}f(x)${w("sin", p.L)}\\,dx`);
  if (p.parity !== "odd") {
    const set = setting(p, "cos");
    const pieces = set.pieces.filter((q) => !isZeroPiece(q));
    const f = frontTex(set.front);
    n.say("המקדם הקבוע הוא חישוב נפרד, בלי הגל", `a_0=${f}${several(pieces.map((q) => { const t = polyLike(q); return `\\int${limits(q)}${t.sum || t.tex.startsWith("-") ? `\\left(${t.tex}\\right)` : t.tex === "1" ? "" : t.tex}\\,dx`; }))}=${f}${several(pieces.map((q) => `\\left[${plain(q)}\\right]${limits(q)}`))}=${N.latex(s.a0)}`);
    writeCoef(n, s, "cos");
  }
  if (p.parity !== "even") writeCoef(n, s, "sin");
  for (const x of s.special) {
    const wave = (fn: Fn) => `\\${fn} ${angle(p.L, x.n)}`;
    const line = (fn: Fn, c: Num, name: string) => `${name}_{${x.n}}=${frontTex(N.inverse(p.L)!)}\\int_{${from}}^{${to}}f(x)${wave(fn)}\\,dx=${N.latex(c)}`;
    if (p.parity !== "odd") n.say(`הנוסחה לא תקפה ב-$n=${x.n}$, כי המכנה מתאפס. מחשבים את המקדם הזה לבד, עם זהות של זווית כפולה`, line("cos", x.a, "a"));
    if (p.parity !== "even") n.say(`הנוסחה לא תקפה ב-$n=${x.n}$, כי המכנה מתאפס. מחשבים את המקדם הזה לבד, עם זהות של זווית כפולה`, line("sin", x.b, "b"));
  }
}
export function solveSeries(p: Problem): Answer {
  const s = seriesOf(p);
  const n = new Notes();
  coefficients(n, s);
  const all = generalTex(s);
  n.say("הטור", `f(x)\\sim ${all}`);
  const short = halved(s);
  if (short) n.say("רק חלק מהאיברים נשארים, ולכן אפשר לכתוב גם כך", `f(x)\\sim ${short}`);
  const first = firstTerms(s);
  if (first && first !== all) n.say("האיברים הראשונים", `f(x)\\sim ${first}`);
  const list = jumps(p);
  if (!list.length) n.tell("הפונקציה המחזורית רציפה, ולכן לפי משפט דיריכלה הטור מתכנס אליה בכל נקודה.");
  else {
    n.tell("לפי משפט דיריכלה, בנקודת רציפות הטור מתכנס לערך הפונקציה, ובקפיצה הוא מתכנס לאמצע הקפיצה:");
    for (const j of list) n.aside("הממוצע של שני הגבולות", `x=${N.latex(j.x)}:\\quad \\frac{f(x^+)+f(x^-)}{2}=${N.latex(N.times(HALF, N.add(j.left, j.right)))}`);
  }
  return { question: question(p, "מצאו את טור פורייה שלה."), steps: n.steps, answer: `f(x)\\sim ${all}`, verified: checked(s) };
}

// ---------- sums of numbers ----------

/** Σ values[n mod m]·nᵏ/den, a sum of numbers with a repeating pattern. */
interface Group { n: number; den: Den | null; mod: number; values: Num[] }
interface Pattern { sum: string; factor: Num; at: (k: number) => number; index: "n" | "k" }

/** The sum in its usual form, times a number: 4·Σ 1/(2k−1)². */
export function patternOf(g: Group, skip: readonly number[] = []): Pattern | null {
  const v = (i: number) => g.values[i % g.mod];
  const [mod] = [Math.max(g.mod, 4)];
  if (g.mod > 4 || mod % g.mod) return null;
  const [v0, v1, v2, v3] = [v(4), v(1), v(2), v(3)];
  const eq = N.same;
  const low = Math.max(0, -g.n);
  const up = Math.max(0, g.n);
  const make = (name: string, value: (k: number) => number, factor: Num, sign: ((k: number) => number) | null, step: number): Pattern => {
    const index = step === 1 && name === "n" ? "n" : "k";
    const den = g.den && step === 2 && !name.includes("-") ? { a: N.times(N.r0(4), g.den.a), b: g.den.b } : g.den;
    const wide = name.length > 1;
    const inside = (k: number, x: string) => (k === 0 ? "" : k === 1 ? x : wide ? `\\left(${x}\\right)^{${k}}` : `${x}^{${k}}`);
    const denominator = den ? (name.includes("-") ? `${N.latex(den.a) === "1" ? "" : N.latex(den.a)}\\left(${name}\\right)^{2}${N.latex(den.b).startsWith("-") ? "" : "+"}${N.latex(den.b)}` : C.denTex(den).replace(/n/g, index)) : inside(low, name);
    const top = [sign ? `(-1)^{${index}+1}` : "", up ? (wide ? `\\left(${name}\\right)` : name) : ""].join("") || "1";
    const banned = skip.filter((m) => (step === 2 ? (name.includes("-") ? m % 2 === 1 : m % 2 === 0) : true)).map((m) => (step === 2 ? (name.includes("-") ? (m + 1) / 2 : m / 2) : m));
    let first = 1;
    while (banned.includes(first)) first++;
    const rest = banned.filter((b) => b > first);
    const under = rest.length ? `\\substack{${index}=${first}\\\\ ${index}\\ne ${rest.join(",")}}` : `${index}=${first}`;
    return {
      sum: `\\sum_{${under}}^{\\infty}${denominator ? `\\frac{${top}}{${denominator}}` : top}`, factor, index,
      at: (k) => { if (k < first || rest.includes(k)) return 0; const x = value(k); return ((sign ? sign(k) : 1) * x ** g.n) / (g.den ? N.value(g.den.a) * x * x + N.value(g.den.b) : 1); },
    };
  };
  const alt = (k: number) => (k % 2 ? 1 : -1);
  if (eq(v0, v1) && eq(v1, v2) && eq(v2, v3)) return make("n", (k) => k, v1, null, 1);
  if (eq(v0, v2) && eq(v1, v3) && eq(v0, N.neg(v1))) return make("n", (k) => k, v1, alt, 1);
  if (N.isZero(v0) && N.isZero(v2)) return eq(v1, v3) ? make("2k-1", (k) => 2 * k - 1, v1, null, 2) : eq(v1, N.neg(v3)) ? make("2k-1", (k) => 2 * k - 1, v1, alt, 2) : null;
  if (N.isZero(v1) && N.isZero(v3)) {
    const scale = (c: Num) => (g.den ? N.times(N.r0(2 ** up), c) : N.times(g.n >= 0 ? N.r0(2 ** g.n) : N.r0(1, 2 ** -g.n), c));
    const p = eq(v0, v2) ? make("k", (k) => 2 * k, scale(v2), null, 2) : eq(v0, N.neg(v2)) ? make("k", (k) => 2 * k, scale(v2), alt, 2) : null;
    if (!p) return null;
    const k2 = N.value(v2) / N.value(p.factor);
    return { ...p, at: (k) => p.at(k) * k2 };
  }
  return null;
}
/** The limit of the partial sums, by Richardson's extrapolation over whole blocks. */
export function limitOf(at: (k: number) => number): number {
  const M = 512;
  const S: number[] = [];
  let sum = 0;
  for (let k = 1; k <= M * 16; k++) { sum += at(k); if ([M, 2 * M, 4 * M, 8 * M, 16 * M].includes(k)) S.push(sum); }
  let row = S;
  for (let j = 1; row.length > 1; j++) row = row.slice(1).map((v, i) => (2 ** j * v - row[i]) / (2 ** j - 1));
  return row[0];
}
const lcm = (a: number, b: number): number => { const g = (x: number, y: number): number => (y ? g(y, x % y) : x); return (a * b) / g(a, b); };
const denKey = (d: Den | null) => (d ? `${N.latex(d.a)};${N.latex(d.b)}` : "");
/** The coefficients times the waves at a point, collected by the power of n. */
function groupsAt(s: Series, sigma: Rat): Group[] {
  const all = [...s.a.map((t) => ({ t, wave: "cos" as Fn })), ...s.b.map((t) => ({ t, wave: "sin" as Fn }))];
  const out: Group[] = [];
  for (const { t, wave } of all) {
    const mod = lcm(t.rho.n === 0n ? 1 : 2 * Number(t.rho.d), sigma.n === 0n ? 1 : 2 * Number(sigma.d));
    if (mod > 24) throw new NoWay("הנקודה הזאת לא נותנת סכום פשוט. נסה 0, חצי מחזור או רבע מחזור");
    const values = Array.from({ length: mod }, (_, i) => {
      const [a, b] = [Math.cos, Math.sin].map((f) => f);
      const x = (t.fn === "cos" ? a : b)((i * Math.PI * Number(t.rho.n)) / Number(t.rho.d)) * (wave === "cos" ? a : b)((i * Math.PI * Number(sigma.n)) / Number(sigma.d));
      const q = N.fractionOf(Math.abs(x) < 1e-12 ? 0 : x, 4);
      if (!q) throw new NoWay("בנקודה הזאת הגלים לא מקבלים ערכים פשוטים. נסה 0, חצי מחזור או רבע מחזור");
      return N.times(q, t.num);
    });
    let g = out.find((o) => o.n === t.n && denKey(o.den) === denKey(t.den));
    if (!g) out.push((g = { n: t.n, den: t.den, mod: 1, values: [N.ZERO] }));
    const m = lcm(g.mod, mod);
    const old = g;
    g.values = Array.from({ length: m }, (_, i) => N.add(old.values[i % old.values.length], values[i % mod]));
    g.mod = m;
  }
  return out.filter((g) => g.values.some((v) => !N.isZero(v))).map(shortest);
}
/** The same pattern with the shortest period. */
function shortest(g: Group): Group {
  for (let m = 1; m < g.mod; m++) if (g.mod % m === 0 && g.values.every((v, i) => N.same(v, g.values[i % m]))) return { ...g, mod: m, values: g.values.slice(0, m) };
  return g;
}
/** top/bottom, divided when the bottom is one term. */
function quotient(top: Num, bottom: Num): { tex: string; value: number } {
  const value = N.value(top) / N.value(bottom);
  const by = N.inverse(bottom);
  if (by) return { tex: N.latex(N.mul(top, by)), value };
  const { q, p } = N.content([top, bottom]);
  const k = N.mono(Q.inv(q), -p);
  let [a, b] = [N.mul(top, k), N.mul(bottom, k)];
  if (N.value(b) < 0) [a, b] = [N.neg(a), N.neg(b)];
  return { tex: `\\frac{${N.latex(a)}}{${N.latex(b)}}`, value };
}
/** Writes: known = Σ, and isolates the sum. */
function isolate(n: Notes, groups: readonly Group[], known: Num, skip: readonly number[]): { answer: string; verified: boolean } {
  if (!groups.length) throw new NoWay("כל האיברים מתאפסים בנקודה הזאת, ולכן לא מתקבל סכום. נסה נקודה אחרת");
  const pats = groups.map((g) => patternOf(g, skip));
  if (pats.some((p) => !p)) throw new NoWay("בנקודה הזאת מתקבל סכום בלי תבנית פשוטה. נסה נקודה אחרת");
  const list = pats as Pattern[];
  const total = sumTex(list.map((p) => { const t = N.latex(p.factor); return t === "1" ? p.sum : t === "-1" ? `-${p.sum}` : `${p.factor.length > 1 ? `\\left(${t}\\right)` : t}${p.sum}`; }));
  n.say("מוציאים את המספרים מהסכום ומעבירים אגף", `${total}=${N.latex(known)}`);
  const numbers = list.reduce((s, p) => s + N.value(p.factor) * limitOf(p.at), 0);
  const verified = Math.abs(numbers - N.value(known)) < 1e-6 * (1 + Math.abs(numbers));
  if (list.length > 1) return { answer: `${total}=${N.latex(known)}`, verified };
  const [p] = list;
  const q = quotient(known, p.factor);
  const answer = `${p.sum}=${q.tex}`;
  n.say("מבודדים את הסכום", answer);
  if (list.length === 1 && p.index === "n" && /\\frac\{1\}\{n\^\{(\d+)\}\}/.test(p.sum) && !skip.length) {
    const k = -groups[0].n;
    n.tell(`מכאן גם הסכום על האי-זוגיים בלבד: מורידים את הזוגיים, שהם $\\frac{1}{${2 ** k}}$ מהסכום כולו, ונשאר $${N.latex(N.times(N.r0(2 ** k - 1, 2 ** k), N.mul(known, N.inverse(p.factor)!)))}$.`);
  }
  return { answer, verified };
}
/** What the series gives at the point x₀: the value of f, or the middle of a jump. */
export function meanAt(p: Problem, x0: Num): { value: Num; jump: boolean } {
  const x = N.value(x0);
  const [start, end] = [N.value(p.pieces[0].from), N.value(p.pieces[p.pieces.length - 1].to)];
  if (x < start - 1e-9 || x > end + 1e-9) throw new NoWay("הנקודה צריכה להיות בתוך המחזור שנתת");
  const edge = p.pieces.findIndex((q) => Math.abs(N.value(q.from) - x) < 1e-9);
  if (edge < 0 && Math.abs(x - end) > 1e-9) return { value: C.valueAt(p.pieces.find((q) => x > N.value(q.from) && x < N.value(q.to))!, x0), jump: false };
  const i = Math.max(0, edge);
  const before = p.pieces[(i || p.pieces.length) - 1];
  const [left, right] = [C.valueAt(before, before.to), C.valueAt(p.pieces[i], p.pieces[i].from)];
  return { value: N.times(HALF, N.add(left, right)), jump: !N.same(left, right) };
}
export function solvePoint(p: Problem, x0: Num): Answer {
  const s = seriesOf(p);
  const n = new Notes();
  const all = generalTex(s);
  n.say("טור פורייה של הפונקציה (הדרך נמצאת בשאלה \"הטור\")", `f(x)\\sim ${all}`);
  const mean = meanAt(p, x0);
  const x = N.latex(x0);
  n.say(mean.jump ? `ב-$x=${x}$ יש קפיצה, ולכן הטור מתכנס לאמצע שלה` : `הפונקציה המחזורית רציפה ב-$x=${x}$, ולכן הטור מתכנס שם לערך שלה`, `S\\left(${x}\\right)=${mean.jump ? r`\frac{f(x^+)+f(x^-)}{2}=` : ""}${N.latex(mean.value)}`);
  const sigma = C.ratio(x0, p.L);
  const groups = groupsAt(s, sigma);
  const w = (fn: Fn, m: number) => C.waveAt(fn, Q.mul(sigma, N.r0(m)));
  const lone = N.add(...s.special.map((o) => N.add(N.times(w("cos", o.n), o.a), N.times(w("sin", o.n), o.b))));
  const half = N.times(HALF, s.a0);
  const parts = ([["cos", s.a], ["sin", s.b]] as const).filter(([, c]) => c.length).map(([fn, c]) => { return `${factorTex(C.coefTex(c))}\\cdot\\${fn}\\left(${C.omegaTex(p.L, "n")}\\cdot ${x === "0" ? "0" : N.bracketed(x0)}\\right)`; });
  n.say(`מציבים $x=${x}$ בטור`, `${N.latex(mean.value)}=${sumTex([N.isZero(half) ? "" : N.latex(half), N.isZero(lone) ? "" : N.latex(lone), parts.length ? summed(under(s), parts) : ""])}`);
  const { answer, verified } = isolate(n, groups, N.sub(mean.value, N.add(half, lone)), specialsIn(s));
  return { question: question(p, `הציבו $x=${x}$ בטור פורייה שלה, ומצאו את הסכום שמתקבל.`), steps: n.steps, answer, verified: verified && checked(s) };
}
export function solveParseval(p: Problem): Answer {
  const s = seriesOf(p);
  const n = new Notes();
  n.say("טור פורייה של הפונקציה (הדרך נמצאת בשאלה \"הטור\")", `f(x)\\sim ${generalTex(s)}`);
  const L = N.latex(p.L);
  const [from, to] = [N.latex(p.pieces[0].from), N.latex(p.pieces[p.pieces.length - 1].to)];
  const one = frontTex(N.inverse(p.L)!);
  n.aside(`שוויון פרסבל, עם $L=${L}$`, r`${one}\int_{${from}}^{${to}}f^2(x)\,dx=\frac{a_0^2}{2}+\sum_{n=1}^{\infty}\left(a_n^2+b_n^2\right)`);
  const half = p.parity !== "";
  const pieces = half ? rightHalf(p) : p.pieces;
  const squares = pieces.flatMap(squared);
  const energy = N.mul(N.mul(half ? N.int(2) : num1, N.inverse(p.L)!), C.area(squares));
  const shown = pieces.filter((q) => !isZeroPiece(q));
  n.say(half ? "אגף שמאל. הריבוע הוא פונקציה זוגית, ולכן מספיק חצי מחזור" : "אגף שמאל", `${frontTex(N.mul(half ? N.int(2) : num1, N.inverse(p.L)!))}${several(shown.map((q) => { const t = polyLike(q); return `\\int${limits(q)}${/^\d$/.test(t.tex) ? `${t.tex}^{2}` : `\\left(${t.tex}\\right)^{2}`}\\,dx`; }))}=${N.latex(energy)}`);
  const right = Math.abs(numeric(p.pieces, (_, y) => y * y) / N.value(p.L) - N.value(energy)) < 1e-7 * (1 + N.value(energy));
  const [ra, rb] = [C.residues(s.a), C.residues(s.b)];
  if (!ra || !rb) throw new NoWay("הריבועים של המקדמים לא מתקבצים לסכום אחד פשוט. נסה פונקציה אחרת, או הצבה של נקודה");
  const part = (g: NonNullable<typeof ra>): Group | null => (g.values.every(N.isZero) ? null : { n: 2 * g.n, den: g.den, mod: g.mod, values: g.values.map((v) => N.mul(v, v)) });
  const [ga, gb] = [part(ra), part(rb)];
  let groups: { g: Group; squared: boolean }[];
  const den = ga?.den ?? gb?.den ?? null;
  if (ga && gb && den && denKey(ga.den) === denKey(gb.den) && ga.n === 0 && gb.n === 2 && ga.mod === gb.mod && ga.values.every((v, i) => N.same(N.mul(v, den.a), N.mul(gb.values[i], den.b)))) {
    // (a² + n²)/(a² + n²)² is reduced
    groups = [{ g: { ...ga, values: gb.values.map((v) => N.mul(v, N.inverse(den.a)!)) }, squared: false }];
    n.tell("במונה של $a_n^2+b_n^2$ מופיע אותו ביטוי שבמכנה, ולכן הוא מצטמצם פעם אחת.");
  } else if (den) throw new NoWay("הסכום של פרסבל לפונקציה הזאת הוא עם מכנה בריבוע, והכלי לא כותב אותו. נסה הצבה של נקודה");
  else if (ga && gb && ga.n === gb.n) { const m = lcm(ga.mod, gb.mod); groups = [{ g: shortest({ ...ga, mod: m, values: Array.from({ length: m }, (_, i) => N.add(ga.values[i % ga.mod], gb.values[i % gb.mod])) }), squared: true }]; } else groups = [ga, gb].filter((g) => g !== null).map((g) => ({ g: shortest(g), squared: true }));
  const lone = N.add(...s.special.map((o) => N.add(N.mul(o.a, o.a), N.mul(o.b, o.b))));
  const zero = N.times(HALF, N.mul(s.a0, s.a0));
  const square = (c: Coef) => { const cases = C.casesTex(c); return cases ? C.coefTex(c) : C.coefTex(c).replace(/^-/, ""); };
  const terms = [s.a, s.b].filter((c) => c.length).map((c) => `\\left(${square(c)}\\right)^{2}`);
  if (!terms.length) throw new NoWay("הטור סופי, ולכן פרסבל לא נותן סכום אינסופי");
  n.say("מציבים את המקדמים", `${N.latex(energy)}=${sumTex([N.isZero(zero) ? "" : N.latex(zero), N.isZero(lone) ? "" : N.latex(lone), `\\sum_{${under(s)}}^{\\infty}${terms.length > 1 ? `\\left[${terms.join("+")}\\right]` : terms[0]}`])}`);
  const { answer, verified } = isolate(n, groups.map((x) => x.g), N.sub(energy, N.add(zero, lone)), specialsIn(s));
  return { question: question(p, "בעזרת שוויון פרסבל, מצאו את הסכום שמתקבל מהמקדמים."), steps: n.steps, answer, verified: verified && right && checked(s) };
}

// ---------- the complex form ----------

/** i after the number at the beginning: 6i(−1)ⁿ, 2ix, i(cos α − 1). */
function putI(t: string): string {
  if (t.startsWith("-")) return `-${putI(t.slice(1))}`;
  if (isSumTex(t)) return `i\\left(${t}\\right)`;
  if (t.startsWith("\\frac{")) {
    let deep = 0;
    let end = 5;
    for (; end === 5 || deep > 0; end++) deep += t[end] === "{" ? 1 : t[end] === "}" ? -1 : 0;
    return `\\frac{${putI(t.slice(6, end).slice(0, -1))}}${t.slice(end)}`;
  }
  const [, lead = "", rest = ""] = /^(\d+)?(?:\\cdot )?(.*)$/.exec(t) ?? [];
  return `${lead === "1" && !rest ? "" : lead}i${rest}`;
}

export function solveComplex(p: Problem): Answer {
  const s = seriesOf(p);
  const n = new Notes();
  const L2 = N.inverse(N.times(TWO, p.L))!;
  const [from, to] = [N.latex(p.pieces[0].from), N.latex(p.pieces[p.pieces.length - 1].to)];
  const w = C.omegaTex(p.L, "n");
  const x = w.startsWith("\\frac{") ? w.replace("}{", "x}{") : `${w}x`;
  const e = (sign: string) => `e^{${sign}${putI(x)}}`;
  n.say("הצורה המרוכבת של הטור", `f(x)\\sim\\sum_{n=-\\infty}^{\\infty}c_n${e("")},\\qquad c_n=${frontTex(L2)}\\int_{${from}}^{${to}}f(x)${e("-")}\\,dx`);
  n.aside("הקשר למקדמים הרגילים, לפי נוסחת אוילר $e^{-i\\theta}=\\cos\\theta-i\\sin\\theta$", r`c_n=\frac{a_n-ib_n}{2},\qquad c_{-n}=\frac{a_n+ib_n}{2}=\overline{c_n},\qquad c_0=\frac{a_0}{2}`);
  if (p.parity) n.tell(p.parity === "even" ? "הפונקציה זוגית, ולכן $b_n=0$ וכל $c_n$ ממשי." : "הפונקציה אי-זוגית, ולכן $a_n=0$ וכל $c_n$ מדומה טהור.");
  n.say("המקדמים הרגילים (הדרך נמצאת בשאלה \"הטור\")", `a_0=${N.latex(s.a0)},\\qquad a_n=${C.coefTex(s.a)},\\qquad b_n=${C.coefTex(s.b)}`);
  const c0 = N.times(HALF, s.a0);
  n.say("האיבר הקבוע", `c_0=${N.latex(c0)}`);
  const [re, im] = [C.scale(s.a, N.mono(HALF)), C.scale(s.b, N.mono(Q.neg(HALF)))];
  const reTex = re.length ? C.coefTex(re) : "";
  const imTex = im.length ? C.coefTex(im) : "";
  const cn = reTex || imTex ? sumTex([reTex, imTex ? putI(imTex) : ""]) : "0";
  const skip = specialsIn(s);
  n.say("לכל $n$ אחר, חיובי או שלילי", `c_n=\\frac{a_n-ib_n}{2}=${cn},\\qquad n\\ne 0${skip.map((m) => `,\\pm ${m}`).join("")}`);
  const cases = C.casesTex(re.length ? re : im);
  if (cases && !(re.length && im.length)) n.say("לפי הזוגיות של n", `c_n=${re.length ? cases : `i\\cdot ${cases}`}`);
  const lone = s.special.map((o) => {
    const [a, b] = [N.times(HALF, o.a), N.times(Q.neg(HALF), o.b)];
    const t = (sign: 1 | -1) => sumTex([N.isZero(a) ? "" : N.latex(a), N.isZero(b) ? "" : putI(N.latex(sign > 0 ? b : N.neg(b)))]);
    n.say(`בנפרד, כי שם הנוסחה לא תקפה`, `c_{${o.n}}=${t(1)},\\qquad c_{-${o.n}}=${t(-1)}`);
    const wave = (sign: string) => `e^{${sign}${putI(angle(p.L, o.n))}}`;
    const put = (c: string, x: string) => (c === "0" ? "" : `${/[+-]/.test(c.slice(1)) && isSumTex(c) ? `\\left(${c}\\right)` : c}${x}`);
    return sumTex([put(t(1), wave("")), put(t(-1), wave("-"))]);
  }).filter((t) => t !== "0");
  const answer = `f(x)\\sim ${sumTex([N.isZero(c0) ? "" : N.latex(c0), ...lone, cn === "0" ? "" : summed(`n\\ne 0${skip.map((m) => `,\\pm ${m}`).join("")}`, [`${factorTex(cn)}${e("")}`], "")])}`;
  n.say("הטור", answer);
  n.aside("חזרה למקדמים הרגילים", r`a_n=c_n+c_{-n},\qquad b_n=i\left(c_n-c_{-n}\right)`);
  // c_n from its own definition, for positive and negative n
  const verified = checked(s) && [-3, -2, -1, 1, 2, 3].filter((k) => !skip.includes(Math.abs(k))).every((k) => {
    const x = numeric(p.pieces, (t, y) => y * Math.cos(k * omega(p) * t)) / (2 * N.value(p.L));
    const y = -numeric(p.pieces, (t, v) => v * Math.sin(k * omega(p) * t)) / (2 * N.value(p.L));
    return close(C.coefAt(re, k) + 1, x + 1) && close(C.coefAt(im, k) + 1, y + 1);
  });
  return { question: question(p, "מצאו את טור פורייה שלה בצורה המרוכבת."), steps: n.steps, answer, verified };
}
