import { constant, degree, factorise, fromPoly, polyAdd, polyDivide, polyMul, scaled, termsOf, toPoly, toRational, total, trim, type Poly } from "../analysis/poly";
import { factorsOf, isExp } from "../analysis/factors";
import { bin, call, evaluate, isConstant, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { close, fraction, Notes, NoWay, tex } from "../steps/common";
import { domain, N, type Answer } from "./domain";
import { inX, polyIn } from "./sum";
import { expression, linearExpr, one, sized, timesFact, timesPoly, type Coef } from "./term";

/** A function as a power series: rational functions through the geometric series, and the known series of e^x, sin, cos, ln, arctan and (1 + x)^α. */
const r = String.raw;
/** Σ c(n)·u^{kn+m} from n = from. A binomial series has its own coefficient. */
interface Piece {
  coef: Coef;
  k: number;
  m: number;
  from: number;
  alpha?: number;
}
const binomial = (a: number, n: number) => { let x = 1; for (let i = 0; i < n; i++) x *= (a - i) / (i + 1); return x; };
const coefficient = (p: Piece, n: number) => { const { ln, sign } = sized(p.coef, n); return (ln === -Infinity ? 0 : sign * Math.exp(ln)) * (p.alpha === undefined ? 1 : binomial(p.alpha, n)); };
const radius = (p: Piece) => (p.coef.facts.length ? Infinity : (1 / Math.abs(p.coef.T)) ** (1 / p.k));
const sum = (from: number, inside: string) => `\\sum_{n=${from}}^{\\infty}${/^\{?-/.test(inside) ? `\\left(${inside}\\right)` : inside}`;
function writePiece(p: Piece, u: Expr): string {
  if (p.alpha === undefined) return sum(p.from, tex(expression(p.coef, { base: u, k: p.k, m: p.m })));
  const rest = tex(expression(p.coef, { base: u, k: p.k, m: p.m }));
  return sum(p.from, `\\binom{${N(p.alpha)}}{n}${/^[\d-]/.test(rest) ? "\\cdot " : ""}${rest}`);
}

/** c·u^k + b, or null. */
function monomial(e: Expr, v: string): { b: number; c: number; k: number } | null {
  const p = toPoly(e, v);
  if (!p || degree(p) < 1) return null;
  const at = p.map((c, i) => (i && Math.abs(c) > 1e-12 ? i : 0)).filter(Boolean);
  return at.length === 1 ? { b: p[0], c: p[at[0]], k: at[0] } : null;
}
/** q0(1 − s·uᵏ)^j */
function binomialPower(Q: Poly): { q0: number; s: number; k: number; j: number } | null {
  const d = degree(Q);
  if (Math.abs(Q[0]) < 1e-12) return null;
  for (let j = 1; j <= 3; j++) {
    if (d % j) continue;
    const k = d / j;
    const s = -Q[k] / (Q[0] * j);
    const base: Poly = [1, ...Array<number>(k - 1).fill(0), -s];
    let p: Poly = [Q[0]];
    for (let i = 0; i < j; i++) p = polyMul(p, base);
    if (s && p.every((x, i) => Math.abs(x - (Q[i] ?? 0)) < 1e-9 * (1 + Math.abs(Q[0])))) return { q0: Q[0], s, k, j };
  }
  return null;
}
/** Solves a small system by elimination. */
function solve(A: number[][], b: number[]): number[] | null {
  const M = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < M.length; c++) {
    const best = M.map((row, i) => [i >= c ? Math.abs(row[c]) : -1, i]).sort((x, y) => y[0] - x[0])[0];
    if (best[0] < 1e-12) return null;
    [M[c], M[best[1]]] = [M[best[1]], M[c]];
    for (let i = 0; i < M.length; i++) if (i !== c) { const f = M[i][c] / M[c][c]; for (let j = c; j <= M.length; j++) M[i][j] -= f * M[c][j]; }
  }
  return M.map((row, i) => { const x = row[M.length] / row[i]; return Math.abs(x) < 1e-12 ? 0 : x; });
}
/** u^p·c·C(n+j−1, j−1)·sⁿ·u^{kn} */
function geometric(c: number, p: number, s: number, k: number, j: number): Piece {
  let coef: Coef = { ...one(), c, T: s };
  if (j === 2) coef = timesPoly(coef, [1, 1], 1);
  if (j === 3) coef = timesPoly(timesPoly({ ...coef, c: c / 2 }, [1, 1], 1), [2, 1], 1);
  return { coef, k, m: p, from: 0 };
}
/** 1/(1 − t)^j as a series, as it's written before the substitution. */
const KNOWN = [r`\frac{1}{1-t}=\sum_{n=0}^{\infty}t^{n}`, r`\frac{1}{\left(1-t\right)^{2}}=\left(\frac{1}{1-t}\right)'=\sum_{n=0}^{\infty}\left(n+1\right)t^{n}`, r`\frac{1}{\left(1-t\right)^{3}}=\frac{1}{2}\left(\frac{1}{1-t}\right)''=\sum_{n=0}^{\infty}\frac{\left(n+1\right)\left(n+2\right)}{2}t^{n}`];

class Expansion {
  readonly n = new Notes();
  readonly pieces: Piece[] = [];
  /** A polynomial that is added to the series. */
  poly: Poly = [0];
  private readonly seen = new Set<string>();
  constructor(readonly v: string) {}
  get u() { return variable(this.v); }
  private known(why: string, latex: string) { if (!this.seen.has(latex)) this.n.say(why, latex); this.seen.add(latex); }
  add(...p: Piece[]) { this.pieces.push(...p); }
  private show(left: Expr | string, ...p: Piece[]) { this.n.say("מציבים בטור הידוע", `${typeof left === "string" ? left : tex(left)}=${p.map((x) => writePiece(x, this.u)).join("+").replace(/\+-/g, "-")}`); }

  rational(P: Poly, Q: Poly, why?: Expr) {
    if (Math.abs(Q[0]) < 1e-12) throw new NoWay("הפונקציה לא מוגדרת במרכז הפיתוח, ולכן אין לה שם טור חזקות. בחרו מרכז אחר");
    const { quotient, rest } = polyDivide(P, Q);
    const [q, R] = [trim(quotient), trim(rest)];
    if (degree(q) >= 0) {
      this.poly = polyAdd(this.poly, q);
      if (degree(R) < 0) return;
      this.n.say("מחלקים את הפולינומים", `${tex(bin("/", fromPoly(P, this.v), fromPoly(Q, this.v)))}=${tex(bin("+", fromPoly(q, this.v), bin("/", fromPoly(R, this.v), fromPoly(Q, this.v))))}`);
    }
    const lone = R.filter((x) => Math.abs(x) > 1e-12).length === 1;
    const direct = binomialPower(Q);
    if (direct && (lone || direct.k > 1)) return this.geo(R, direct, why);
    const f = factorise(Q);
    if (!f) throw new NoWay("המכנה לא מתפרק לגורמים פשוטים, ולכן אין איבר כללי פשוט");
    const parts: { top: Poly; under: Poly; r: number; power: number }[] = [];
    for (const { poly, power } of f.factors) {
      if (poly.length === 3 && (power > 1 || Math.abs(poly[1]) > 1e-9)) throw new NoWay("יש במכנה גורם ריבועי עם איבר אמצעי, ולכן אין איבר כללי פשוט. אפשר לבחור מרכז אחר, במרכז הפרבולה");
      if (power > 3) throw new NoWay("יש במכנה חזקה גבוהה מ-3");
      for (let j = 1; j <= power; j++) {
        let under: Poly = [1];
        for (let i = 0; i < j; i++) under = polyMul(under, poly);
        for (let t = 0; t < poly.length - 1; t++) parts.push({ top: t ? [0, 1] : [1], under, r: -poly[0], power: poly.length === 2 ? j : -1 });
      }
    }
    const d = degree(Q);
    const cols = parts.map((p) => polyMul(p.top, polyDivide(Q, p.under).quotient));
    const x = solve(Array.from({ length: d }, (_, i) => cols.map((c) => c[i] ?? 0)), Array.from({ length: d }, (_, i) => R[i] ?? 0));
    if (!x) throw new NoWay("הפירוק לשברים חלקיים לא נמצא");
    const live = parts.map((p, i) => ({ ...p, A: x[i] })).filter((p) => Math.abs(p.A) > 1e-10);
    if (live.length > 1) this.n.say("מפרקים לשברים חלקיים", `${tex(bin("/", fromPoly(R, this.v), fromPoly(Q, this.v)))}=${tex(total(live.map((p) => fractionOf(p.A, p.top, p.under, this.v))))}`);
    for (const p of live) this.geo(p.top.map((c) => c * p.A), binomialPower(p.under)!, live.length > 1 ? fractionOf(p.A, p.top, p.under, this.v) : undefined);
  }
  private geo(R: Poly, { q0, s, k, j }: { q0: number; s: number; k: number; j: number }, left?: Expr) {
    this.known(j === 1 ? "הטור ההנדסי" : "גוזרים את הטור ההנדסי", `${KNOWN[j - 1]},\\qquad |t|<1`);
    const u = this.u;
    const t = scaled(s, k === 1 ? u : bin("^", u, num(k)));
    const under = bin("-", num(1), t);
    const Q = Array.from({ length: j }).reduce<Poly>((p) => polyMul(p, [1, ...Array<number>(k - 1).fill(0), -s]), [q0]);
    const front = R.map((c) => c / q0);
    const shape = fromPoly(front, this.v);
    const body = bin("/", num(1), j > 1 ? bin("^", under, num(j)) : under);
    const e = left ?? bin("/", polyIn(R, u), polyIn(Q, u));
    const lead = shape.t === "num" && shape.v === 1 ? tex(body) : `${shape.t === "bin" && (shape.op === "+" || shape.op === "-") ? `\\left(${tex(shape)}\\right)` : tex(shape)}\\cdot ${tex(body)}`;
    this.n.say(`מביאים לצורה של הטור ההנדסי, עם $t=${tex(t)}$`, `${tex(e)}=${lead}`);
    const made = front.map((c, p): Piece | null => (Math.abs(c) < 1e-12 ? null : geometric(c, p, s, k, j))).filter((p): p is Piece => p !== null);
    this.show(e, ...made);
    this.add(...made);
  }

  /** c·uᵖ·g(…) */
  term(e: Expr) {
    const v = this.v;
    const rat = toRational(e, v);
    if (rat) { const p = toPoly(e, v); if (p) this.poly = polyAdd(this.poly, p); else this.rational(rat[0], rat[1]); return; }
    const { c, items } = factorsOf(e);
    const special = items.filter((i) => !(i.base.t === "var" && Number.isInteger(i.power)));
    const p = items.filter((i) => !special.includes(i)).reduce((s, i) => s + i.power, 0);
    if (special.length !== 1) throw new NoWay("למכפלה כזאת אין איבר כללי פשוט. אפשר לקבל את האיברים הראשונים בכלי \"מעבדת טיילור\"");
    const [{ base, power }] = special;
    const before = this.pieces.length;
    const poly = this.poly;
    this.poly = [0];
    this.special(base, power);
    // times c·uᵖ
    const mine = this.pieces.splice(before);
    const lifted = mine.map((x): Piece => ({ ...x, coef: { ...x.coef, c: x.coef.c * c }, m: x.m + p }));
    const own = this.poly;
    if (p < 0 && degree(own) >= 0) {
      if (own.slice(0, -p).some((x) => Math.abs(x) > 1e-12)) throw new NoWay("הפונקציה לא מוגדרת במרכז הפיתוח, ולכן אין לה שם טור חזקות");
    }
    this.poly = polyAdd(poly, p >= 0 ? [...Array<number>(p).fill(0), ...own.map((x) => x * c)] : own.slice(-p).map((x) => x * c));
    if (p || !close(c, 1)) {
      if (lifted.some((x) => x.k * x.from + x.m < 0)) throw new NoWay("הפונקציה לא מוגדרת במרכז הפיתוח, ולכן אין לה שם טור חזקות");
      this.n.say(p < 0 ? `מחלקים ב-$${v}${p < -1 ? `^{${-p}}` : ""}$` : p > 0 ? `מכפילים ב-$${tex(scaled(c, bin("^", variable(v), num(p)))).replace(/\^\{1\}/, "")}$` : "כופלים בקבוע", `${tex(e)}=${lifted.map((x) => writePiece(x, this.u)).join("+").replace(/\+-/g, "-")}`);
    }
    this.add(...lifted);
  }

  private special(g: Expr, power: number) {
    const [v, u] = [this.v, this.u];
    const inner = isExp(g);
    if (inner) return this.exp(inner, power, bin("^", { t: "const", name: "e" }, scaled(power, inner)));
    if (g.t === "bin" && g.op === "^" && isConstant(g.a, v)) {
      const q = evaluate(g.a, {});
      const x = scaled(power, g.b);
      this.n.say("עוברים לבסיס $e$", `${tex(g)}=e^{${tex(g.b)}\\ln ${N(q)}}`);
      return this.exp(bin("*", constant(Math.log(q)), x), 1, g);
    }
    if (g.t === "call" && (g.fn === "sin" || g.fn === "cos" || g.fn === "sinh" || g.fn === "cosh")) {
      const arg = monomial(g.args[0], v);
      if (!arg) throw new NoWay("בתוך הפונקציה צריך להיות ביטוי כמו $2x$ או $x^2$");
      if (power === 2 && (g.fn === "sin" || g.fn === "cos")) {
        const s = g.fn === "sin" ? -1 : 1;
        this.n.say("מורידים את החזקה בזהות של זווית כפולה", `${tex(bin("^", g, num(2)))}=\\frac{1${s > 0 ? "+" : "-"}${tex(call("cos", inX(bin("*", num(2), g.args[0]), v)))}}{2}`);
        this.wave("cos", { b: 2 * arg.b, c: 2 * arg.c, k: arg.k }, s / 2);
        this.poly = polyAdd(this.poly, [0.5]);
        return;
      }
      if (power !== 1) throw new NoWay("לחזקה כזאת אין איבר כללי פשוט");
      return this.wave(g.fn, arg, 1);
    }
    if (g.t === "call" && g.fn === "ln" && power === 1) return this.ln(g.args[0]);
    if (g.t === "call" && g.fn === "atan" && power === 1) {
      const arg = monomial(g.args[0], v);
      if (!arg || arg.b) throw new NoWay("ב-$\\arctan$ צריך להיות ביטוי כמו $x$ או $x^2$, בלי מספר חופשי");
      this.known(r`$\arctan$ היא אינטגרל של טור הנדסי, ולכן מבצעים אינטגרציה איבר־איבר`, r`\arctan t=\int_{0}^{t}\frac{ds}{1+s^{2}}=\int_{0}^{t}\sum_{n=0}^{\infty}\left(-1\right)^{n}s^{2n}\,ds=\sum_{n=0}^{\infty}\frac{\left(-1\right)^{n}t^{2n+1}}{2n+1}`);
      const p: Piece = { coef: timesPoly({ ...one(), c: arg.c, T: -(arg.c ** 2) }, [1, 2], -1), k: 2 * arg.k, m: arg.k, from: 0 };
      this.show(g, p);
      return this.add(p);
    }
    // (A + B·uᵏ)^α
    const arg = monomial(g, v);
    if (arg && !Number.isInteger(power)) {
      if (arg.b <= 0) throw new NoWay("הפונקציה לא מוגדרת סביב המרכז, או שאינה גזירה בו, ולכן אין לה שם טור חזקות");
      this.known("טור הבינום", r`\left(1+t\right)^{\alpha}=\sum_{n=0}^{\infty}\binom{\alpha}{n}t^{n},\qquad \binom{\alpha}{n}=\frac{\alpha\left(\alpha-1\right)\cdots\left(\alpha-n+1\right)}{n!},\quad |t|<1`);
      const p: Piece = { coef: { ...one(), c: arg.b ** power, T: arg.c / arg.b }, k: arg.k, m: 0, from: 0, alpha: power };
      const t = scaled(arg.c / arg.b, arg.k === 1 ? u : bin("^", u, num(arg.k)));
      this.n.say("מציבים", `\\alpha=${N(power)},\\qquad t=${tex(t)}`);
      this.show(power === 0.5 ? call("sqrt", g) : power === -0.5 ? bin("/", num(1), call("sqrt", g)) : bin("^", g, constant(power)), p);
      return this.add(p);
    }
    throw new NoWay("אין לפונקציה הזאת טור ידוע עם איבר כללי. אפשר לקבל את האיברים הראשונים בכלי \"מעבדת טיילור\"");
  }
  private exp(inside: Expr, power: number, shown: Expr) {
    const arg = monomial(inside, this.v);
    if (!arg) throw new NoWay("במעריך צריך להיות ביטוי כמו $2x$ או $-x^2$");
    this.known("הטור הידוע", r`e^{t}=\sum_{n=0}^{\infty}\frac{t^{n}}{n!}`);
    if (arg.b) this.n.say("מפרידים את החלק הקבוע", `${tex(shown)}=${N(Math.exp(power * arg.b))}\\cdot e^{${tex(scaled(power * arg.c, arg.k === 1 ? this.u : bin("^", this.u, num(arg.k))))}}`);
    const p: Piece = { coef: timesFact({ ...one(), c: Math.exp(power * arg.b), T: power * arg.c }, 1, 0, -1), k: arg.k, m: 0, from: 0 };
    this.show(shown, p);
    this.add(p);
  }
  private wave(fn: "sin" | "cos" | "sinh" | "cosh", { b, c, k }: { b: number; c: number; k: number }, times: number) {
    const hyper = fn.endsWith("h");
    const t = scaled(c, k === 1 ? this.u : bin("^", this.u, num(k)));
    const basic = (f: string, factor: number): Piece => {
      const odd = f.startsWith("sin");
      return { coef: timesFact({ ...one(), c: factor * (odd ? c : 1), T: (hyper ? 1 : -1) * c * c }, 2, Number(odd), -1), k: 2 * k, m: odd ? k : 0, from: 0 };
    };
    const known = (f: string) => { const odd = f.startsWith("sin"); this.known("הטור הידוע", `\\${f} t=\\sum_{n=0}^{\\infty}\\frac{${hyper ? "" : r`\left(-1\right)^{n}`}t^{${odd ? "2n+1" : "2n"}}}{\\left(${odd ? "2n+1" : "2n"}\\right)!}`); };
    if (!b) { known(fn); const p = basic(fn, times); this.show(times === 1 ? call(fn, t) : `${N(times)}${tex(call(fn, t))}`, p); return this.add(p); }
    if (hyper) throw new NoWay("בפונקציה היפרבולית צריך ביטוי בלי מספר חופשי");
    const [S, C] = [Math.sin(b), Math.cos(b)].map((x) => (Math.abs(x) < 1e-12 ? 0 : x));
    this.n.say("מפרקים בנוסחת הסכום", fn === "sin" ? `\\sin\\left(${N(b)}+t\\right)=\\sin ${N(b)}\\cos t+\\cos ${N(b)}\\sin t=${tex(total([scaled(S, call("cos", variable("t"))), scaled(C, call("sin", variable("t")))]))},\\qquad t=${tex(t)}` : `\\cos\\left(${N(b)}+t\\right)=\\cos ${N(b)}\\cos t-\\sin ${N(b)}\\sin t=${tex(total([scaled(C, call("cos", variable("t"))), scaled(-S, call("sin", variable("t")))]))},\\qquad t=${tex(t)}`);
    for (const [f, x] of (fn === "sin" ? [["cos", S], ["sin", C]] : [["cos", C], ["sin", -S]]) as ["sin" | "cos", number][]) {
      if (!x) continue;
      known(f);
      this.add(basic(f, x * times));
    }
  }
  private ln(inside: Expr) {
    const rat = toRational(inside, this.v);
    if (!rat) throw new NoWay("בתוך $\\ln$ צריך להיות ביטוי כמו $1+x$ או מנה של ביטויים כאלה");
    const list: { b: number; c: number; k: number; sign: number }[] = [];
    let free = 1;
    for (const [p, sign] of [[rat[0], 1], [rat[1], -1]] as [Poly, number][]) {
      const q = trim(p);
      if (degree(q) < 1) { free *= q[0] ** sign; continue; }
      const direct = monomial(fromPoly(q, this.v), this.v);
      if (direct) { list.push({ ...direct, sign }); continue; }
      const f = factorise(q);
      if (!f) throw new NoWay("הביטוי שבתוך $\\ln$ לא מתפרק לגורמים");
      free *= f.lead ** sign;
      for (const { poly, power } of f.factors) {
        const m = monomial(fromPoly(poly, this.v), this.v);
        if (!m) throw new NoWay("הביטוי שבתוך $\\ln$ לא מתפרק לגורמים פשוטים");
        // (x − 3) and the sign that comes with it
        const s = m.b < 0 ? -1 : 1;
        free *= s ** power;
        list.push({ b: s * m.b, c: s * m.c, k: m.k, sign: sign * power });
      }
    }
    const zero = free * list.reduce((x, f) => x * f.b ** f.sign, 1);
    if (!(zero > 0) || list.some((f) => Math.abs(f.b) < 1e-12)) throw new NoWay("הפונקציה לא מוגדרת במרכז הפיתוח, ולכן אין לה שם טור חזקות");
    for (const f of list) if (f.b < 0) { f.b = -f.b; f.c = -f.c; }
    const lnOf = (f: { b: number; c: number; k: number }) => call("ln", polyIn([1, ...Array<number>(f.k - 1).fill(0), f.c / f.b], this.u));
    const parts = [...(close(zero, 1) ? [] : [constant(Math.log(zero))]), ...list.map((f) => scaled(f.sign, lnOf(f)))];
    if (parts.length > 1) this.n.say("מפרקים בחוקי הלוגריתם, כך שבכל אחד יהיה $1$ ועוד משהו", `${tex(call("ln", inside))}=${tex(total(parts))}`);
    this.poly = polyAdd(this.poly, [close(zero, 1) ? 0 : Math.log(zero)]);
    this.known(r`$\ln\left(1+t\right)$ היא אינטגרל של טור הנדסי, ולכן מבצעים אינטגרציה איבר־איבר`, r`\ln\left(1+t\right)=\int_{0}^{t}\frac{ds}{1+s}=\sum_{n=0}^{\infty}\frac{\left(-1\right)^{n}t^{n+1}}{n+1}=\sum_{n=1}^{\infty}\frac{\left(-1\right)^{n+1}t^{n}}{n}`);
    for (const f of list) {
      const p: Piece = { coef: timesPoly({ ...one(), c: -f.sign, T: -f.c / f.b }, [0, 1], -1), k: f.k, m: 0, from: 1 };
      this.show(scaled(f.sign, lnOf(f)), p);
      this.add(p);
    }
  }
}
function fractionOf(A: number, top: Poly, under: Poly, v: string): Expr {
  const [p, q] = fraction(Math.abs(A)) ?? [Math.abs(A), 1];
  const t = top.length > 1 ? scaled(p, variable(v)) : num(p);
  const e = bin("/", t, scaled(q, factored(under, v)));
  return A < 0 ? { t: "neg", a: e } : e;
}
/** (x − 2)² and not x² − 4x + 4. */
function factored(p: Poly, v: string): Expr {
  const f = factorise(p);
  return f && f.factors.length === 1 && f.factors[0].power > 1 ? bin("^", fromPoly(f.factors[0].poly, v), num(f.factors[0].power)) : fromPoly(p, v);
}

/** Two series that differ only in the sign of every second term: half of the terms cancel. */
function halves(a: Piece, b: Piece): Piece | null {
  if (a.alpha !== undefined || b.alpha !== undefined || a.k !== b.k || a.m !== b.m || a.from !== b.from || !close(a.coef.T, -b.coef.T) || !close(Math.abs(a.coef.c), Math.abs(b.coef.c))) return null;
  const rest = (c: Coef) => JSON.stringify({ ...c, c: 0, T: 0 });
  if (rest(a.coef) !== rest(b.coef)) return null;
  const odd = close(a.coef.c, -b.coef.c);
  const plus = a.coef.T > 0 ? a : b;
  const e = Number(odd);
  let coef: Coef = { ...one(), c: 2 * plus.coef.c * plus.coef.T ** e, T: plus.coef.T ** 2 };
  for (const { p, power } of plus.coef.polys) coef = timesPoly(coef, p.reduceRight<Poly>((s, c) => polyAdd(polyMul(s, [e, 2]), [c]), [0]), power);
  for (const f of plus.coef.facts) coef = timesFact(coef, 2 * f.a, f.b + e * f.a, f.power);
  return { coef, k: 2 * a.k, m: a.m + e * a.k, from: Math.max(0, Math.ceil((a.from - e) / 2)) };
}
const alike = (a: Piece, b: Piece) => a.alpha === undefined && b.alpha === undefined && a.k === b.k && a.m === b.m && a.from === b.from;

const readFunction = (latex: string): Expr => {
  const { ggb, variables } = latexToGgb(latex.replace(/^\s*(?:y|[fgh]\s*(?:\\left\(x\\right\)|\(x\)))\s*=/, ""));
  if (variables.some((v) => v !== "x")) throw new NoWay("כתבו פונקציה של $x$ בלבד");
  return parseExpr(ggb);
};
/** ∛u as a power. */
const rooted = (e: Expr): Expr => (e.t === "neg" ? { t: "neg", a: rooted(e.a) } : e.t === "bin" ? bin(e.op, rooted(e.a), rooted(e.b)) : e.t === "call" && e.fn === "cbrt" ? bin("^", e.args[0], constant(1 / 3)) : e.t === "call" && e.fn === "nroot" ? bin("^", e.args[0], bin("/", num(1), e.args[1])) : e);
/** sin x·cos x → ½ sin 2x */
function doubled(e: Expr): Expr {
  const { c, items } = factorsOf(e);
  const [s, k] = ["sin", "cos"].map((fn) => items.find((i) => i.base.t === "call" && i.base.fn === fn && i.power === 1));
  if (!s || !k || JSON.stringify((s.base as { args: Expr[] }).args) !== JSON.stringify((k.base as { args: Expr[] }).args)) return e;
  const rest = items.filter((i) => i !== s && i !== k).map((i) => bin("^", i.base, num(i.power)));
  return [...rest, call("sin", inX(bin("*", num(2), (s.base as { args: Expr[] }).args[0]), "x"))].reduce((a, b) => bin("*", a, b), constant(c / 2));
}

/** A coefficient as it's written: 1/5040, e/2, (ln 2)²/2. */
function exactTex(c: number, i: number, list: readonly Piece[]): string {
  const f = fraction(c, 1e5);
  if (f && Math.abs(f[0] / f[1] - c) < 1e-14 * (1 + Math.abs(c)) && Math.abs(f[0] / f[1] / c - 1) < 1e-9) return f[1] === 1 ? String(f[0]) : `\\frac{${f[0]}}{${f[1]}}`;
  const mine = list.filter((p) => (i - p.m) % p.k === 0 && (i - p.m) / p.k >= p.from);
  if (mine.length === 1) {
    const n = (i - mine[0].m) / mine[0].k;
    const odd = (x: number) => !fraction(x, 1e4);
    const { c: k, T } = mine[0].coef;
    const [a, b] = [odd(Math.abs(k)) ? Math.abs(k) : 1, odd(Math.abs(T)) ? Math.abs(T) : 1];
    const g = fraction(c / (a * b ** n), 1e6);
    if (g) {
      const e = [...(a === 1 ? [] : [constant(a)]), ...(b === 1 || !n ? [] : [n === 1 ? constant(b) : bin("^", constant(b), num(n))])].reduce<Expr>((x, y) => (x.t === "num" && x.v === 1 ? y : bin("*", x, y)), num(1));
      const [top, under] = e.t === "bin" && e.op === "/" && e.b.t === "num" ? [e.a, e.b.v * g[1]] : [e, g[1]];
      return tex(bin("/", g[0] === 1 ? top : bin("*", num(g[0]), top), num(under)));
    }
  }
  return N(c);
}
function firstTerms(coefs: readonly number[], base: Expr, list: readonly Piece[]): string {
  const u = base.t === "var" ? base.name : `\\left(${tex(base)}\\right)`;
  const parts = coefs.flatMap((c, i) => {
    if (Math.abs(c) < 1e-14) return [];
    const plain = exactTex(Math.abs(c), i, list);
    const size = i && plain.startsWith("\\ln") ? `\\left(${plain}\\right)` : plain; // not ln 2x
    return [`${c < 0 ? "-" : "+"}${size === "1" && i ? "" : size}${i ? `${u}${i > 1 ? `^{${i}}` : ""}` : ""}`];
  });
  return parts.length ? parts.join("").replace(/^\+/, "") : "0";
}

export interface ExpandAnswer extends Answer { /** The first coefficients, for the graph. */ coefs: number[]; f: Expr; R: number }
export function expand(latex: string, at: number): ExpandAnswer {
  const f = readFunction(latex);
  if (isConstant(f, "x")) throw new NoWay("זו פונקציה קבועה");
  if (toPoly(f, "x") && at === 0) throw new NoWay("זה פולינום, והוא כבר הטור של עצמו. בחרו מרכז אחר או פונקציה אחרת");
  const v = at ? "y" : "x";
  const E = new Expansion(v);
  const { n } = E;
  const shifted = at ? inX(substitute(f, "x", polyIn([at, 1], variable("y"))), "y") : f;
  if (at) n.say(`כדי לפתח סביב $x_0=${N(at)}$ מסמנים`, `y=${tex(polyIn([-at, 1], variable("x")))},\\qquad f=${tex(shifted)}`);
  const rat = toRational(shifted, v);
  // (1 − cos x)/x²: the numerator first, and then every term is divided
  const low = !rat && shifted.t === "bin" && shifted.op === "/" && termsOf(shifted.a).length > 1 ? toPoly(shifted.b, v) : null;
  const by = low && low.length > 1 && low.slice(0, -1).every((x) => Math.abs(x) < 1e-12) ? { p: low.length - 1, c: low[low.length - 1] } : null;
  if (by) for (const t of termsOf((shifted as Extract<Expr, { t: "bin" }>).a)) E.term(doubled(rooted(t)));
  else if (rat) { if (degree(rat[1]) === 0) E.poly = rat[0].map((c) => c / rat[1][0]); else E.rational(rat[0], rat[1], degree(rat[0]) < degree(rat[1]) ? shifted : undefined); }
  else for (const t of termsOf(shifted)) E.term(doubled(rooted(t)));

  // joining
  let list = [...E.pieces];
  const parts = list.length;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const h = halves(list[i], list[j]);
    if (h) { list = [...list.slice(0, i), h, ...list.slice(i + 1, j), ...list.slice(j + 1)]; n.tell("בשני הטורים אותם איברים, חלקם בסימן הפוך. חצי מהאיברים מתבטלים והשאר נכפלים ב-2."); break; }
  }
  // the first term of a series against the same power outside: 1/2 − 1/2 + …
  for (const [i, p] of list.entries()) {
    const e = p.k * p.from + p.m;
    const c = coefficient(p, p.from);
    if (Math.abs(E.poly[e] ?? 0) < 1e-12 || !close(E.poly[e], -c)) continue;
    n.tell(`האיבר הראשון של הטור מתבטל עם האיבר שמחוץ לסכום, ולכן הסכום מתחיל מ-$n=${p.from + 1}$.`);
    E.poly = E.poly.map((x, j) => (j === e ? 0 : x));
    list[i] = { ...p, from: p.from + 1 };
  }
  if (by) {
    if (E.poly.slice(0, by.p).some((x) => Math.abs(x) > 1e-12) || list.some((p) => p.k * p.from + p.m < by.p)) throw new NoWay("הפונקציה לא מוגדרת במרכז הפיתוח, ולכן אין לה שם טור חזקות");
    n.say("מחלקים כל איבר ב-", tex((shifted as Extract<Expr, { t: "bin" }>).b));
    E.poly = E.poly.slice(by.p).map((x) => x / by.c);
    list = list.map((p) => ({ ...p, m: p.m - by.p, coef: { ...p.coef, c: p.coef.c / by.c } }));
  }
  const base = at ? polyIn([-at, 1], variable("x")) : variable("x");
  const text: string[] = [];
  const pol = trim(E.poly);
  if (degree(pol) >= 0) text.push(tex(at ? total(pol.map((c, i) => (Math.abs(c) < 1e-12 ? null : i ? scaled(c, i > 1 ? bin("^", base, num(i)) : base) : constant(c))).filter((x): x is Expr => x !== null)) : fromPoly(pol, "x")));
  const used = new Set<Piece>();
  for (const p of list) {
    if (used.has(p)) continue;
    const same = list.filter((q) => q === p || (!used.has(q) && alike(p, q)));
    same.forEach((q) => used.add(q));
    if (same.length === 1) text.push(writePiece(p, base));
    else {
      const inside = same.map((q) => tex(expression(q.coef))).join("+").replace(/\+-/g, "-");
      const e = linearExpr(p.k, p.m);
      text.push(`\\sum_{n=${p.from}}^{\\infty}\\left(${inside}\\right)${at ? `\\left(${tex(base)}\\right)` : "x"}^{${tex(e)}}`);
    }
  }
  const series = text.join("+").replace(/\+-/g, "-");
  if (parts > 1 || degree(pol) >= 0 || at) n.say(at ? "מחברים, וחוזרים ל-$x$" : "מחברים", `f(x)=${series}`);
  if (at && !list.length) throw new NoWay("זה פולינום, והפיתוח שלו סופי");

  const coefs = Array<number>(60).fill(0);
  pol.forEach((c, i) => { coefs[i] += c; });
  for (const p of list) for (let i = p.from; p.k * i + p.m < coefs.length; i++) coefs[p.k * i + p.m] += coefficient(p, i);
  const first: number[] = [];
  for (const [i, c] of coefs.entries()) { first[i] = c; if (first.filter((x) => Math.abs(x) > 1e-14).length === 4) break; }
  n.say("האיברים הראשונים", `f(x)=${firstTerms(first, base, list)}${coefs.some((c, i) => i >= first.length && Math.abs(c) > 1e-300) ? "+\\cdots" : ""}`);

  // ---- where
  const rho = Math.min(...list.map(radius));
  const R = rho;
  let place: string;
  let ends = true;
  if (R === Infinity) { place = r`x\in\mathbb{R}`; n.say("הטור מתכנס לכל $x$", place); }
  else {
    const near = list.filter((p) => close(radius(p), rho));
    const inside = near.map((p) => ({ p, d: p.alpha === undefined ? domain({ coef: p.coef, k: p.k, m: p.m, alpha: 1, beta: 0, from: p.from }) : null }));
    const at1 = (side: number): boolean | null => {
      const all = inside.map(({ p, d }) => {
        if (d) { const x = d.ends.find((e) => Math.sign(e.x) === side)!.verdict; return x === "unknown" ? null : x !== "diverges"; }
        return p.alpha! > 0 ? true : p.alpha! <= -1 ? false : p.coef.T * side ** p.k > 0;
      });
      if (all.every((x) => x === true)) return true;
      if (all.filter((x) => x === false).length === 1 && all.every((x) => x !== null)) return false;
      // the general term of the sum doesn't go to 0
      const size = (from: number) => Math.max(...coefs.slice(from, from + 12).map((c, i) => Math.abs(c) * R ** (from + i)));
      return size(48) > 0.8 * size(20) ? false : null;
    };
    const [left, right] = [at1(-1), at1(1)];
    ends = left !== null && right !== null;
    place = `x\\in${left ? "\\left[" : "\\left("}${N(at - R)},${N(at + R)}${right ? "\\right]" : "\\right)"}`;
    n.say(`התחום: $|t|<1$ נותן את הרדיוס, ואת הקצוות בודקים בהצבה`, `R=${N(R)},\\qquad ${place}`);
    if (near.some((p) => p.alpha !== undefined)) n.tell("בטור הבינום הקצוות ידועים: כש-$\\alpha>0$ שניהם מתכנסים, כש-$-1<\\alpha<0$ רק $t=1$, וכש-$\\alpha\\le-1$ אף אחד.");
    if (!ends) n.tell("באחד הקצוות לא הוכרע אם הטור מתכנס, בדוק ידנית.");
    else if (left || right) n.tell("בקצה שבו הטור מתכנס הוא שווה לפונקציה לפי משפט אבל, כי הפונקציה רציפה שם.");
  }
  const ok = [0.37, -0.41, 0.18, -0.23].every((q) => { const y = q * Math.min(R, 2); const s = coefs.reduceRight((a, c) => a * y + c, 0); const w = evaluate(f, { x: at + y }); return Math.abs(s - w) < 1e-7 * (1 + Math.abs(w)); });
  n.say("התשובה", `${tex(f)}=${series},\\qquad ${place}`);
  return { question: `פתחו את $f(x)=${tex(f)}$ לטור חזקות סביב $x_0=${N(at)}$, ומצאו היכן הפיתוח נכון.`, steps: n.steps, answer: `${series},\\quad ${place}`, verified: ok && ends, coefs, f, R };
}
