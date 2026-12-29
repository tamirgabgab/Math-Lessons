import { readNumber } from "../draw/nice";
import * as C from "../fourier/coef";
import type { Coef } from "../fourier/coef";
import * as N from "../fourier/num";
import type { Num } from "../fourier/num";
import { functionTex, readRows, type Piece, type Problem as Given } from "../fourier/read";
import { factorTex, frontTex, numeric, recognised, signed, summed, sumTex, writeIntegral, type Answer } from "../fourier/solve";
import { Q } from "../linalg/field";
import { isSumTex, Notes, NoWay } from "../steps/common";

/**
 * Separation of variables on 0 < x < L: the heat equation u_t = k·u_xx and the wave equation u_tt = c²·u_xx.
 * Each end is either held at 0 or free (insulated), and the coefficients come from the exact integrals of `fourier/`.
 */
export type Kind = "heat" | "wave";
export const ENDS = ["zero", "free", "zero-free", "free-zero"] as const;
export type Ends = (typeof ENDS)[number];
/** k or c: a positive number, or a letter that stays in the solution. */
interface Rate { n: Num; letter: string }

export interface Separation {
  kind: Kind;
  ends: Ends;
  rate: Rate;
  L: Num;
  f: Piece[];
  /** u_t(x, 0), for the wave equation only. */
  g: Piece[];
}
type Fn = "cos" | "sin";
/** The shape of the solutions in x: sin or cos of nπx/base, sometimes only for odd n, and with n = 0 as well. */
export interface Modes { fn: Fn; base: Num; odd: boolean; zero: boolean }
export const modesOf = ({ ends, L }: Pick<Separation, "ends" | "L">): Modes => ({
  fn: ends.startsWith("zero") ? "sin" : "cos",
  base: ends.includes("-") ? N.times(N.r0(2), L) : L,
  odd: ends.includes("-"),
  zero: ends === "free",
});

export function readSeparation({ kind, ends, rows, g, rate }: { kind: Kind; ends: Ends; rows: readonly { f: string; from: string; to: string }[]; g: string; rate: string }): Separation {
  const f = readRows(rows).pieces;
  if (!N.isZero(f[0].from)) throw new NoWay("הקטע צריך להתחיל ב-x = 0");
  const L = f[f.length - 1].to;
  if (L.length !== 1) throw new NoWay("אורך הקטע L צריך להיות שבר או כפולה של π");
  return { kind, ends, L, f, g: kind === "wave" && g.trim() && g.trim() !== "0" ? readRows([{ f: g, from: "0", to: rows[rows.length - 1].to }]).pieces : [], rate: readRate(rate, kind) };
}
function readRate(text: string, kind: Kind): Rate {
  const t = text.trim();
  if (/^[a-zA-Z]$/.test(t) && !/[xtuneABCGLTX]/.test(t)) return { n: N.int(1), letter: t };
  const v = readNumber(t);
  const n = v === null ? null : N.recognise(v);
  if (!n || n.length !== 1 || N.value(n) <= 0) throw new NoWay(`${kind === "heat" ? "המקדם k" : "המהירות c"}: צריך מספר חיובי שהוא שבר, או אות אחת כמו ${kind === "heat" ? "k" : "c"}`);
  return { n, letter: "" };
}

// ---------- the coefficients ----------

/** A function by its modes: the constant (n = 0), the formula, and the values where the formula doesn't hold. */
interface Expansion { zero: Num; coef: Coef; lone: Map<number, Num> }
const NOTHING: Expansion = { zero: N.ZERO, coef: [], lone: new Map() };
export function expand(pieces: readonly Piece[], m: Modes, L: Num): Expansion {
  const front = N.times(N.r0(2), N.inverse(L)!);
  let coef = C.scale(C.integral(pieces, m.base, m.fn), front);
  // cos(nπ/2) and cos nπ are known when n is odd
  if (m.odd) coef = C.joined(coef.flatMap((t) => (t.fn === "sin" || t.rho.n === 0n ? [t] : t.rho.d === 1n ? [{ ...t, num: N.neg(t.num), rho: Q.zero }] : t.rho.n === 1n && t.rho.d === 2n ? [] : [t])));
  const lone = new Map(C.specials(pieces, m.base).filter((n) => n && !(m.odd && n % 2 === 0)).map((n) => [n, recognised(measured(pieces, m, L, n), n)]));
  return { zero: m.zero ? N.mul(N.inverse(L)!, C.area(pieces)) : N.ZERO, coef, lone };
}
const measured = (pieces: readonly Piece[], m: Modes, L: Num, n: number) => (2 / N.value(L)) * numeric(pieces, (x, y) => y * Math[m.fn]((n * Math.PI * x) / N.value(m.base)));
const numberAt = (e: Expansion, n: number) => { const l = e.lone.get(n); return l ? N.value(l) : C.coefAt(e.coef, n); };
/** The coefficient at n, exactly, or null when it isn't a short number. */
const exactAt = (e: Expansion, n: number) => e.lone.get(n) ?? C.exactAt(e.coef, n);

/** One mode: its frequency in x, the rate of the decay or the frequency in time, and what multiplies cos and sin (or e^…). */
export interface Mode { n: number; mu: number; w: number; a: number; b: number }
export interface Known { fn: Fn; start: number; drift: number; list: Mode[] }
export function modes(p: Separation, count: number): Known {
  const m = modesOf(p);
  const [f, g] = [expand(p.f, m, p.L), expand(p.g, m, p.L)];
  const r = N.value(p.rate.n);
  return {
    fn: m.fn, start: N.value(f.zero), drift: N.value(g.zero),
    list: Array.from({ length: count }, (_, i) => {
      const n = m.odd ? 2 * i + 1 : i + 1;
      const mu = (n * Math.PI) / N.value(m.base);
      const w = p.kind === "heat" ? r * mu * mu : r * mu;
      return { n, mu, w, a: numberAt(f, n), b: p.kind === "wave" ? numberAt(g, n) / w : 0 };
    }),
  };
}
/** What multiplies the shape of a mode at the time t. */
export const inTime = (kind: Kind, { w, a, b }: Mode, t: number) => (kind === "heat" ? a * Math.exp(-w * t) : a * Math.cos(w * t) + b * Math.sin(w * t));
/** u(x, t) by its first modes. */
export const solutionOf = (p: Separation, { fn, start, drift, list }: Known = modes(p, 60)) => (x: number, t: number) => list.reduce((s, m) => s + inTime(p.kind, m, t) * Math[fn](m.mu * x), start + drift * t);

// ---------- how it is written ----------

const ofTime = (fn: string, inside: string) => (inside === "t" ? `\\${fn} t` : inside.startsWith("\\frac{") ? `\\${fn}${inside}` : `\\${fn}\\left(${inside}\\right)`);

class Writer {
  readonly m: Modes;
  /** What multiplies n in x, and in time. */
  readonly mu: Num;
  readonly w: Num;
  constructor(readonly p: Separation) {
    this.m = modesOf(p);
    this.mu = N.mul(N.mono(Q.one, 1), N.inverse(this.m.base)!);
    this.w = p.kind === "heat" ? N.mul(p.rate.n, N.mul(this.mu, this.mu)) : N.mul(p.rate.n, this.mu);
  }
  /** In place of n: a number is multiplied in. */
  private put(m: Num, n: number | "n", power: number, tail: string) {
    return n === "n" ? C.product(m, power === 2 ? "n^{2}" : "n", tail) : C.product(N.times(N.r0(n ** power), m), "", tail);
  }
  x(n: number | "n") { return n === "n" ? C.waveTex(this.m.fn, this.m.base) : `\\${this.m.fn} ${C.anglesTex(this.m.base, n)}`; }
  decay(n: number | "n") { return `e^{-${this.put(this.w, n, 2, `${this.p.rate.letter}t`)}}`; }
  time(fn: Fn, n: number | "n") { return ofTime(fn, this.put(this.w, n, 1, `${this.p.rate.letter}t`)); }
  omega(n: number | "n") { return this.put(this.w, n, 1, this.p.rate.letter); }
  eigenvalue(n: number | "n") { return this.put(N.mul(this.mu, this.mu), n, 2, ""); }
}

const END_WORDS: Record<Kind, Record<Ends, string>> = {
  heat: { zero: "שני הקצוות מוחזקים בטמפרטורה 0", free: "שני הקצוות מבודדים, ולכן הנגזרת לפי $x$ מתאפסת בהם", "zero-free": "הקצה השמאלי בטמפרטורה 0, והקצה הימני מבודד", "free-zero": "הקצה השמאלי מבודד, והקצה הימני בטמפרטורה 0" },
  wave: { zero: "שני קצות המיתר קשורים", free: "שני קצות המיתר חופשיים, ולכן השיפוע מתאפס בהם", "zero-free": "הקצה השמאלי קשור, והקצה הימני חופשי", "free-zero": "הקצה השמאלי חופשי, והקצה הימני קשור" },
};
/** What is at the left end, and at the right one: zero or free. */
export const endsOf = (ends: Ends) => (ends.includes("-") ? ends.split("-") : [ends, ends]);
/** u(0,t)=0 or u_x(0,t)=0, for each end. `inX`: the same for X. */
function ends({ ends, L }: Separation, inX: boolean): [string, string] {
  const [left, right] = endsOf(ends);
  const one = (end: string, at: string) => (inX ? `X${end === "zero" ? "" : "'"}(${at})=0` : `u${end === "zero" ? "" : "_x"}(${at},t)=0`);
  return [one(left, "0"), one(right, N.latex(L))];
}
const functionOf = (name: string, pieces: Piece[]) => functionTex({ pieces } as Given).replace(/^f\(x\)/, name);
/** Only odd n or only even n are left in the sum: the coefficient for these alone. */
function halfOf(coef: Coef): { odd: boolean; coef: Coef } | null {
  const all = C.residues(coef);
  if (!coef.length || !all || all.mod !== 2) return null;
  const at = all.values.findIndex((v) => !N.isZero(v));
  return N.isZero(all.values[1 - at]) ? { odd: at === 1, coef: [{ num: all.values[at], n: all.n, den: all.den, fn: "cos", rho: Q.zero }] } : null;
}

export function solveSeparation(p: Separation): Answer {
  const n = new Notes();
  const { kind, L } = p;
  const heat = kind === "heat";
  const write = new Writer(p);
  const { m } = write;
  const r = p.rate.letter || N.latex(p.rate.n);
  // \\pi X, and not the unknown command \\piX
  const front = (what: string) => (r === "1" ? "" : what.replace(/\\pi$/, "\\pi "));
  const square = p.rate.letter ? `${r}^{2}` : N.latex(N.mul(p.rate.n, p.rate.n));
  const by = front(heat ? r : square);
  const equation = `${heat ? "u_t" : "u_{tt}"}=${by}u_{xx}`;
  const edge = N.latex(L);
  const [left, right] = ends(p, false);
  const start = [functionOf("u(x,0)", p.f), ...(heat ? [] : [`u_t(x,0)=${p.g.length ? functionOf("", p.g).replace(/^=/, "") : "0"}`])];
  const question = `פתרו בהפרדת משתנים את ${heat ? "משוואת החום" : "משוואת הגלים"} $${equation}$ עבור $0<x<${edge}$ ו-$t>0$. ${END_WORDS[kind][p.ends]}: $${left}$, $${right}$. ${heat ? "הטמפרטורה בהתחלה" : "המצב והמהירות בהתחלה"}: $${start[0]}$${start[1] ? ` וגם $${start[1]}$` : ""}.`;

  // ---------- the separation ----------
  const lhs = heat ? "XT'" : "XT''";
  n.say("מחפשים פתרונות שהם מכפלה של פונקציה של $x$ בפונקציה של $t$, ומציבים במשוואה", `u(x,t)=X(x)\\,T(t)\\quad\\Rightarrow\\quad ${lhs}=${by}X''T`);
  n.say(`מחלקים ב-$${by}XT$. אגף אחד תלוי רק ב-$t$ והשני רק ב-$x$, ולכן שניהם שווים לאותו מספר קבוע`, `\\frac{T'${heat ? "" : "'"}}{${by}T}=\\frac{X''}{X}=-\\lambda`);
  const [x0, xL] = ends(p, true);
  n.say("מתקבלות שתי משוואות רגילות, ותנאי השפה עוברים ל-$X$", `X''+\\lambda X=0,\\quad ${x0},\\ ${xL}\\qquad\\qquad T'${heat ? "" : "'"}+\\lambda ${by}T=0`);

  // ---------- the eigenvalues ----------
  const sin = m.fn === "sin";
  n.tell(m.zero
    ? "כש-$\\lambda<0$ הפתרון הוא $X=Ae^{\\mu x}+Be^{-\\mu x}$, ושני תנאי השפה נותנים $A=B=0$.\nכש-$\\lambda=0$ הפתרון הוא $X=Ax+B$, והתנאים נותנים $A=0$. לכן **גם $X=1$ הוא פתרון**, עם $\\lambda_0=0$."
    : "כש-$\\lambda<0$ הפתרון הוא $X=Ae^{\\mu x}+Be^{-\\mu x}$, וכש-$\\lambda=0$ הוא $X=Ax+B$. בשני המקרים תנאי השפה נותנים $A=B=0$, ולכן צריך $\\lambda>0$.");
  n.say("כש-$\\lambda=\\mu^2>0$", "X=A\\cos\\mu x+B\\sin\\mu x");
  const last = { zero: "B\\sin", free: "-A\\mu\\sin", "zero-free": "B\\mu\\cos", "free-zero": "A\\cos" }[p.ends];
  const angle = edge === "1" ? "\\mu" : `${edge}\\mu`;
  n.say(`מ-$${x0}$ מקבלים $${sin ? "A" : "B"}=0$, ומ-$${xL}$ מקבלים את ערכי $\\mu$${m.odd ? ". הקוסינוס מתאפס בכפולות האי-זוגיות של $\\frac{\\pi}{2}$" : ""}`, `${last}${edge === "1" ? " \\mu" : `\\left(${angle}\\right)`}=0\\quad\\Rightarrow\\quad ${angle}=${m.odd ? "\\frac{n\\pi}{2}" : "n\\pi"},\\qquad n=${m.odd ? "1,3,5,\\dots" : "1,2,3,\\dots"}`);
  n.say("הערכים העצמיים והפונקציות העצמיות", `\\lambda_n=${write.eigenvalue("n")},\\qquad X_n=${write.x("n")}`);
  const Tn = heat ? write.decay("n") : `A_n${write.time("cos", "n")}+B_n${write.time("sin", "n")}`;
  n.say(heat ? "המשוואה של $T$ היא מסדר ראשון, והפתרון שלה דועך" : `המשוואה של $T$ היא תנודה הרמונית${m.zero ? ". כש-$\\lambda=0$ מקבלים $T''=0$, כלומר $T_0=A_0+B_0t$" : ""}`, `T_n=${Tn}`);
  /** The sum over all the modes. */
  const all = (body: string) => summed(m.odd ? "n=1,3,5,\\dots" : "n=1", [`${body}${write.x("n")}`], m.odd ? "" : "\\infty");
  n.say("המשוואה לינארית והומוגנית, ולכן גם סכום של הפתרונות הוא פתרון (סופרפוזיציה)", `u(x,t)=${m.zero ? (heat ? "C_0+" : "A_0+B_0t+") : ""}${all(heat ? `C_n${Tn}` : `\\left(${Tn}\\right)`)}`);

  // ---------- the coefficients ----------
  const name = heat ? "C" : "A";
  const f = expand(p.f, m, L);
  const g = expand(p.g, m, L);
  const total = (c: string) => `${m.zero ? `${c}_0+` : ""}${all(`${c}_n`)}`;
  const coefficients = (what: string, pieces: Piece[], e: Expansion) => {
    if (!pieces.length || pieces.every((q) => !q.terms.length)) return;
    const own = [...e.lone].filter(([, c]) => !N.isZero(c));
    const modesOnly = !e.coef.length && pieces.length === 1 && pieces[0].terms.every((t) => !t.k && !t.a.n && (t.w === m.fn || (!t.w && m.zero)));
    if (modesOnly) {
      n.tell(`הפונקציה כבר כתובה כסכום של פונקציות עצמיות, ולכן לא צריך אינטגרלים. משווים מקדמים: ${[...(N.isZero(e.zero) ? [] : [`$${what}_0=${N.latex(e.zero)}$`]), ...own.map(([k, c]) => `$${what}_{${k}}=${N.latex(c)}$`)].join(", ")}, וכל השאר אפס.`);
      return;
    }
    const two = N.times(N.r0(2), N.inverse(L)!);
    if (m.zero) n.say(`$${what}_0$ הוא הממוצע של הפונקציה על הקטע`, `${what}_0=${frontTex(N.inverse(L)!)}\\int_0^{${edge}}${what === "G" ? "g" : "f"}(x)\\,dx=${N.latex(e.zero)}`);
    writeIntegral(n, { name: `${what}_n`, why: "כופלים בפונקציה עצמית ועושים אינטגרל. כל שאר הפונקציות העצמיות נעלמות (אורתוגונליות)", fn: m.fn, L: m.base, pieces, front: two, coef: e.coef, lone: [...e.lone.keys()], odd: m.odd });
    for (const [k, c] of e.lone) n.say(`ב-$n=${k}$ המכנה מתאפס, ומחשבים את המקדם הזה לבד`, `${what}_{${k}}=${frontTex(two)}\\int_0^{${edge}}${what === "G" ? "g" : "f"}(x)${write.x(k)}\\,dx=${N.latex(c)}`);
  };
  const zeroF = p.f.every((q) => !q.terms.length);
  n.say(`מציבים $t=0$ ומשתמשים ב${heat ? "תנאי ההתחלה" : "מצב ההתחלתי"}`, `u(x,0)=${total(name)}=f(x)`);
  if (zeroF) n.tell(`$f(x)=0$, ולכן כל ה-$${name}_n$ הם אפס.`);
  coefficients(name, p.f, f);
  /** B_n = G_n/ω_n */
  const over = N.inverse(write.w)!;
  const b: Expansion = heat ? NOTHING : { zero: g.zero, coef: C.joined(g.coef.map((t) => ({ ...t, num: N.mul(t.num, over), n: t.n - 1 }))), lone: new Map([...g.lone].map(([k, c]) => [k, N.times(N.r0(1, k), N.mul(c, over))])) };
  if (!heat) {
    if (!p.g.length) n.tell("המהירות ההתחלתית היא אפס, ולכן כל ה-$B_n$ הם אפס.");
    else {
      n.say("גוזרים לפי $t$, מציבים $t=0$, ומשתמשים במהירות ההתחלתית", `u_t(x,0)=${m.zero ? "B_0+" : ""}${all(`B_n\\cdot ${factorTex(write.omega("n"))}`)}=g(x)`);
      n.tell(`נסמן $G_n=B_n\\cdot ${write.omega("n")}$. אלה המקדמים של $g(x)$.`);
      coefficients("G", p.g, g);
      if (b.coef.length) n.say(`מחלקים ב-$${write.omega("n")}$`, `B_n=${lettered(C.coefTex(b.coef), p.rate.letter)}`);
      else n.say("מחלקים בתדירות של כל איבר", [...b.lone].filter(([, c]) => !N.isZero(c)).map(([k, c]) => `B_{${k}}=${lettered(N.latex(c), p.rate.letter)}`).join(",\\quad ") || "B_n=0");
    }
  }

  // ---------- the solution ----------
  const answer = `u(x,t)=${solutionTex(write, f, b)}`;
  n.say("מציבים את המקדמים, וזה הפתרון", answer);
  const few = firstTerms(write, f, b);
  if (few && `u(x,t)=${few}` !== answer) n.say("האיברים הראשונים", `u(x,t)=${few}`);
  n.tell(heat ? later(write, f) : motion(write, b));
  return { question, steps: n.steps, answer, verified: checked(p, m, f, g) };
}
/** A coefficient that is divided by the letter of the speed. */
function lettered(t: string, letter: string): string {
  if (!letter || t === "0") return t;
  const m = /^(-?)\\frac\{((?:[^{}]|\{[^{}]*\})*)\}\{((?:[^{}]|\{[^{}]*\})*)\}$/.exec(t);
  if (m) return `${m[1]}\\frac{${m[2]}}{${isSumTex(m[3]) ? `\\left(${m[3]}\\right)` : m[3]} ${letter}}`;
  return t.startsWith("-") && !isSumTex(t) ? `-\\frac{${t.slice(1)}}{${letter}}` : `\\frac{${t}}{${letter}}`;
}

function solutionTex(write: Writer, f: Expansion, b: Expansion): string {
  const { m, p } = write;
  const heat = p.kind === "heat";
  const out: string[] = [];
  if (!N.isZero(f.zero)) out.push(N.latex(f.zero));
  if (!N.isZero(b.zero)) out.push(signed(b.zero, "t"));
  const lone = [...new Set([...f.lone.keys(), ...b.lone.keys()])].sort((x, y) => x - y);
  const terms = lone.map((k) => oneTerm(write, f, b, k));
  // a mode of one of the functions, where the coefficient of the other isn't short: a sum for each of them
  if (terms.some((t) => !t)) return sumTex([solutionTex(write, f, NOTHING), solutionTex(write, NOTHING, b)]);
  out.push(...terms.flatMap((t) => t!));
  const both = [f.coef, b.coef].filter((c) => c.length);
  if (both.length) {
    // when only odd or only even n are left, the sum says so
    const halves = m.odd ? [] : both.map(halfOf);
    const half = halves.length && halves.every((h) => h && h.odd === halves[0]!.odd && lone.every((k) => (k % 2 === 1) !== h.odd)) ? halves[0]! : null;
    const list = (coef: Coef) => C.coefTex(half && coef.length ? halfOf(coef)!.coef : coef);
    const first = Array.from({ length: 20 }, (_, i) => (m.odd ? 2 * i + 1 : i + 1)).find((k) => !lone.includes(k))!;
    const skipped = half ? [] : lone.filter((k) => k > first);
    const under = half ? `n=${half.odd ? "1,3,5" : "2,4,6"},\\dots` : m.odd ? `n=${first},${first + 2},${first + 4},\\dots` : `n=${first}`;
    const low = skipped.length ? `\\substack{${under}\\\\ n\\ne ${skipped.join(",")}}` : under;
    const inside = heat ? `${factorTex(list(f.coef))}${write.decay("n")}` : (() => {
      const parts = [f.coef.length ? `${factorTex(list(f.coef))}${write.time("cos", "n")}` : "", b.coef.length ? `${factorTex(lettered(list(b.coef), p.rate.letter))}${write.time("sin", "n")}` : ""].filter(Boolean);
      return parts.length > 1 ? `\\left(${sumTex(parts)}\\right)` : parts[0];
    })();
    out.push(summed(low, [`${inside}${write.x("n")}`], half || m.odd ? "" : "\\infty"));
  }
  return sumTex(out);
}
/** The term of one n, with its numbers: [] when it is zero, null when it can't be written shortly. */
function oneTerm(write: Writer, f: Expansion, b: Expansion, k: number): string[] | null {
  const heat = write.p.kind === "heat";
  const [a, c] = [exactAt(f, k), exactAt(b, k)];
  if (!a || !c) return null;
  const { letter } = write.p.rate;
  const parts = heat ? [N.isZero(a) ? "" : signed(a, write.decay(k))] : [N.isZero(a) ? "" : signed(a, write.time("cos", k)), N.isZero(c) ? "" : letter ? `${lettered(N.latex(c), letter)}${write.time("sin", k)}` : signed(c, write.time("sin", k))];
  const list = parts.filter(Boolean);
  return list.length ? [`${list.length > 1 ? `\\left(${sumTex(list)}\\right)` : list[0]}${write.x(k)}`] : [];
}
function firstTerms(write: Writer, f: Expansion, b: Expansion, count = 3): string | null {
  const out: string[] = [];
  if (!N.isZero(f.zero)) out.push(N.latex(f.zero));
  if (!N.isZero(b.zero)) out.push(signed(b.zero, "t"));
  let found = 0;
  for (const k of places(write, f, b)) {
    if (found === count) break;
    const t = oneTerm(write, f, b, k);
    if (!t) return null;
    if (t.length) { out.push(...t); found++; }
  }
  return found < count ? sumTex(out) : `${sumTex(out)}+\\cdots`;
}
/** The values of n where a term is looked for: the first ones, and those that stand alone. */
const places = ({ m }: Writer, ...all: Expansion[]) => [...new Set([...Array.from({ length: 14 }, (_, i) => i + 1), ...all.flatMap((e) => [...e.lone.keys()])])].filter((k) => !m.odd || k % 2).sort((x, y) => x - y);
/** What is left of the heat after a long time. */
function later(write: Writer, f: Expansion): string {
  const first = places(write, f).find((k) => Math.abs(numberAt(f, k)) > 1e-12);
  if (write.m.zero) return `**אחרי זמן רב** כל האיברים דועכים, והטמפרטורה בכל המוט מתקרבת לממוצע ההתחלתי, $${N.latex(f.zero)}$. החום לא יוצא, כי הקצוות מבודדים.`;
  if (!first) return "הפתרון הוא אפס בכל זמן.";
  const term = exactAt(f, first);
  return `**אחרי זמן רב** האיבר עם המעריך הקטן ביותר הוא הגדול ביותר, כי האחרים דועכים מהר יותר${term ? `: $u(x,t)\\approx ${signed(term, `${write.decay(first)}${write.x(first)}`)}$` : ""}. הטמפרטורה שואפת לאפס.`;
}
function motion(write: Writer, b: Expansion): string {
  const { L, rate } = write.p;
  const T = N.mul(N.times(N.r0(write.m.odd ? 4 : 2), L), N.inverse(rate.n)!);
  const c = rate.letter;
  const period = c ? `\\frac{${N.latex(T)}}{${c}}` : N.latex(T);
  return `${N.isZero(b.zero) ? `התנועה מחזורית: התדירויות הן כפולות ${write.m.odd ? "אי-זוגיות " : ""}של $\\omega_1=${write.omega(1)}$, ולכן הכול חוזר אחרי $T=\\frac{2\\pi}{\\omega_1}=${period}$` : `המיתר כולו נע במהירות הממוצעת $${N.latex(b.zero)}$, ומסביב לתנועה הזאת הוא מתנודד במחזור $T=${period}$`}. כל איבר הוא **גל עומד**: צורה קבועה ב-$x$ שהגובה שלה משתנה בזמן.`;
}
/** The coefficients against integrals that are calculated by numbers. */
function checked(p: Separation, m: Modes, f: Expansion, g: Expansion): boolean {
  const near = (a: number, b: number) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(b));
  return ([[p.f, f], [p.g, g]] as const).every(([pieces, e]) => (!m.zero || near(2 * N.value(e.zero), measured(pieces, m, p.L, 0)))
    && Array.from({ length: 7 }, (_, i) => (m.odd ? 2 * i + 1 : i + 1)).every((n) => near(numberAt(e, n), measured(pieces, m, p.L, n))));
}
