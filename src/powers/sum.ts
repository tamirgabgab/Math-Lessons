import { constant, degree, factorise, fromPoly, polyAdd, polyAt, polyDivide, polyMul, scaled, toPoly, total, trim, type Poly } from "../analysis/poly";
import { integrate } from "../analysis/integrate";
import { analyseSeries } from "../analysis/series";
import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { exactly } from "../study/exactly";
import { close, fraction, gcd, Notes, NoWay, tex } from "../steps/common";
import { domain, N, type Answer } from "./domain";
import { baseOf, expression, linearExpr, one, readSeries, sumAt, sumTex, valueOf, type Coef, type Series } from "./term";

/** The sum of a power series, from the geometric series by differentiating and integrating, or from e^x, sin and cos. */
const r = String.raw;
const whole = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
const power = (e: Expr, k: number): Expr => (k === 0 ? num(1) : k === 1 ? e : k < 0 ? bin("/", num(1), power(e, -k)) : bin("^", e, num(k)));
const paren = (t: string) => (/^\{?-/.test(t) ? `\\left(${t}\\right)` : t);

/** The coefficient as a polynomial over a product of n + b. */
function splitCoef(a: Coef): { poly: Poly; poles: { A: number; b: number }[] } {
  if (a.towers.length || a.others.length) throw new NoWay("לטור כזה אין סכום שמתקבל מטור הנדסי או מטור של $e^x$. אפשר לבדוק את התחום שלו בשאלה הראשונה");
  let [top, down]: [Poly, Poly] = [[a.c], [1]];
  for (const { p, power: k } of a.polys) {
    if (!Number.isInteger(k)) throw new NoWay("יש שורש של $n$ במקדמים, ולכן אין לסכום ביטוי פשוט");
    for (let i = 0; i < Math.abs(k); i++) k > 0 ? (top = polyMul(top, p)) : (down = polyMul(down, p));
  }
  const { quotient, rest } = polyDivide(top, down);
  if (degree(down) === 0) return { poly: trim(top.map((x) => x / down[0])), poles: [] };
  const f = factorise(down);
  if (!f || f.factors.some((x) => x.poly.length !== 2)) throw new NoWay("המכנה לא מתפרק לגורמים ליניאריים ב-$n$, ולכן אין לסכום ביטוי פשוט");
  if (f.factors.some((x) => x.power > 1)) throw new NoWay("יש במכנה חזקה כמו $n^2$. לסכום כזה אין ביטוי בפונקציות מוכרות, גם אחרי אינטגרציה");
  const poles = f.factors.map(({ poly: [b] }) => {
    const others = f.factors.filter((x) => x.poly[0] !== b).reduce((s, x) => s * (x.poly[0] - b), f.lead);
    return { A: polyAt(rest, -b) / others, b };
  }).filter((x) => Math.abs(x.A) > 1e-12);
  return { poly: trim(quotient), poles };
}

/** Σ nʲtⁿ from n = 0 is top(t)/(1 − t)^{j+1}. */
function ladder(most: number): Poly[] {
  const list: Poly[] = [[1]];
  for (let j = 0; j < most; j++) {
    const p = list[j];
    const d = p.slice(1).map((x, i) => x * (i + 1));
    list.push(trim(polyMul([0, 1], polyAdd(polyMul([1, -1], d.length ? d : [0]), p.map((x) => x * (j + 1))))));
  }
  return list;
}

/** A polynomial in t over (1 − t)^D, written with u where t = s·uᵏ: 2/(2 − x) and not 1/(1 − x/2). */
export function rationalIn(top0: Poly, D0: number, s: number, k: number, u: Expr, m = 0): Expr {
  let [top, D] = [trim(top0), D0];
  while (D > 0 && Math.abs(polyAt(top, 1)) < 1e-9 && degree(top) > 0) { top = trim(polyDivide(top, [1, -1]).quotient); D--; }
  if (degree(top) < 0) return num(0);
  const [p, q] = fraction(s) ?? [s, 1];
  const up = top.map((c, i) => c * p ** i * q ** (D - i));
  const parts = up.map((c) => fraction(c));
  const lcm = parts.reduce((x, f) => (f ? (x * f[1]) / gcd(x, f[1]) : x), 1);
  const ints = up.map((c) => c * lcm);
  const g = ints.every(whole) ? ints.reduce((x, c) => gcd(x, Math.round(c)), 0) || 1 : 1;
  const lift = (c: Poly): Poly => c.flatMap((x, i) => (i ? [...Array<number>(k - 1).fill(0), x] : [x]));
  // a common power of u goes out
  const low = ints.findIndex((c) => Math.abs(c) > 1e-12);
  const body = polyIn(lift(ints.slice(low).map((c) => c / g)), u);
  const c = g / lcm;
  const [cp, cq] = fraction(c) ?? [c, 1];
  const e = k * low + m;
  const product = (l: Expr[]) => { const x = l.filter((y) => !(y.t === "num" && y.v === 1)); return x.length ? x.reduce((a, b) => bin("*", a, b)) : num(1); };
  const lead = body.t === "num" ? body.v : 1;
  const topE = product([num(cp * lead), ...(e > 0 ? [power(u, e)] : []), ...(body.t === "num" ? [] : [body])]);
  const under = product([num(cq), ...(e < 0 ? [power(u, -e)] : []), ...(D ? [power(polyIn(lift([q, -p]), u), D)] : [])]);
  return bin("/", topE, under);
}
/** 1 + x² with the constant first, as series are written. */
export function polyIn(p: Poly, u: Expr): Expr {
  const terms = p.map((c, i): Expr | null => (Math.abs(c) < 1e-12 ? null : i === 0 ? constant(c) : scaled(c, power(u, i)))).filter((x): x is Expr => x !== null);
  const first = terms.findIndex((_, i) => p.filter((c) => Math.abs(c) >= 1e-12)[i] > 0);
  if (first > 0) terms.unshift(...terms.splice(first, 1));
  return total(terms);
}

/** Without |·| where the inside is positive around 0. */
export const noBars = (e: Expr, v: string): Expr => {
  if (e.t === "call" && e.fn === "abs") { const x = noBars(e.args[0], v); const at0 = evaluate(x, { [v]: 1e-9 }); return at0 >= 0 ? x : scaled(-1, x); }
  if (e.t === "neg") return { t: "neg", a: noBars(e.a, v) };
  if (e.t === "bin") return bin(e.op, noBars(e.a, v), noBars(e.b, v));
  return e.t === "call" ? call(e.fn, ...e.args.map((x) => noBars(x, v))) : e;
};
/** ln(1 − x) and not ln(x − 1) with a sign inside, and −ln(1 − x) for ln(1/(1 − x)). */
const flipped = (e: Expr): Expr => {
  if (e.t === "call" && e.fn === "ln" && e.args[0].t === "neg" && e.args[0].a.t === "bin" && e.args[0].a.op === "-") return call("ln", bin("-", e.args[0].a.b, e.args[0].a.a));
  if (e.t === "neg") { const a = flipped(e.a); return a.t === "neg" ? a.a : { t: "neg", a }; }
  if (e.t === "bin") return bin(e.op, flipped(e.a), flipped(e.b));
  return e;
};

export interface Closed { F: Expr; /** Where the formula has u in a denominator, the sum there is the first term. */ hole: boolean }
/** Σ c(n)·u^{kn+m} as a formula in u. `v` is the letter of u. */
export function closed(s: Pick<Series, "coef" | "k" | "m" | "from">, v: string, n: Notes): Closed {
  const { coef, k, m, from } = s;
  const u = variable(v);
  const U = v === "x" ? "x" : v;
  if (coef.facts.length) return factorials(s, v, n);
  const { poly, poles } = splitCoef(coef);
  const T = coef.T;
  const geo = (inside: string, start: number, out: string, dom: string) => `\\sum_{n=${start}}^{\\infty}${inside}=${out}\\qquad\\left(${dom}\\right)`;
  const simple = close(T, 1) && k === 1;
  const t = simple ? U : "t";
  const parts: Expr[] = [];
  const has = degree(poly) >= 0;
  if (poles.length > 1 || (poles.length && has)) {
    const written = [...(has ? [fromPoly(poly, "n")] : []), ...poles.map(({ A, b }) => pole(A, b))];
    n.say("מפרקים את המקדם לשברים חלקיים, וכל חלק מסכמים לחוד", `${tex(expression({ ...coef, T: 1 }))}=${tex(total(written))}`.replace(/\+-/g, "-"));
  }
  if (has) {
    const d = degree(poly);
    const G = ladder(d);
    if (!simple) n.say("מסמנים", `t=${tex(scaledPower(T, u, k))}`);
    n.say("מתחילים מהטור ההנדסי", geo(`${t}^{n}`, 0, `\\frac{1}{1-${t}}`, `|${t}|<1`));
    for (let j = 1; j <= d; j++) {
      const before = `${j === 1 ? "" : `n${j > 2 ? `^{${j - 1}}` : ""}`}`;
      const nj = `n${j > 1 ? `^{${j}}` : ""}`;
      const prev = tex(rationalIn(G[j - 1], j, 1, 1, variable(t)));
      const over = divideByT(G[j]);
      n.say(j === 1 ? "יש $n$ במונה, ולכן גוזרים איבר־איבר" : "גוזרים שוב", `\\sum_{n=1}^{\\infty}${nj}${t}^{n-1}=\\left(${j === 1 ? "" : `\\sum_{n=1}^{\\infty}${before}${t}^{n}`}${j === 1 ? prev : ""}\\right)'${j === 1 ? "" : `=\\left(${prev}\\right)'`}=${tex(rationalIn(over, j + 1, 1, 1, variable(t)))}`);
      n.say(`מכפילים ב-$${t}$`, `\\sum_{n=1}^{\\infty}${nj}${t}^{n}=${tex(rationalIn(G[j], j + 1, 1, 1, variable(t)))}`);
    }
    // everything over (1 − t)^{d+1}
    let top: Poly = [0];
    poly.forEach((c, j) => { let p = G[j].map((x) => x * c); for (let i = j; i < d; i++) p = polyMul(p, [1, -1]); top = polyAdd(top, p); });
    const missing: Poly = Array.from({ length: from }, (_, i) => polyAt(poly, i));
    if (missing.some((x) => Math.abs(x) > 1e-12)) {
      let p = missing;
      for (let i = 0; i <= d; i++) p = polyMul(p, [1, -1]);
      top = polyAdd(top, p, -1);
      n.tell(`הסכום מתחיל מ-$n=${from}$, ולכן מחסירים את האיברים שלפניו.`);
    }
    const F = rationalIn(top, d + 1, T, k, u, m);
    parts.push(F);
    if (poles.length || !simple || m || d > 0 && poly.filter((x) => x).length > 1 || missing.some((x) => x) || !close(poly[d], 1)) n.say(poles.length ? "החלק הראשון" : "ולכן", `\\sum_{n=${from}}^{\\infty}${paren(tex(expression({ ...one(), T, polys: d > 0 ? [{ p: poly, power: 1 }] : [], c: d > 0 ? 1 : poly[0] }, { base: u, k, m })))}=${tex(F)}`);
  }
  for (const [at, { A, b }] of poles.entries()) {
    const G = poles.length > 1 ? `g_{${at + 1}}` : "g";
    // 1/(n + b) is k/(kn + j)
    const j = k * b;
    if (!whole(j)) throw new NoWay(`המעריך של $${U}$ לא מתאים למכנה: כדי לסכם צריך חזקה כמו $${U}^{${tex(linearExpr(2, Math.round(2 * b)))}}$`);
    const J = Math.round(j);
    if (k * from + J < 1) throw new NoWay("המכנה מתאפס או שלילי בתחילת הסכום, ולכן האינטגרציה מ-0 לא אפשרית");
    const e = linearExpr(k, J);
    const own = { ...one(), T };
    const S = `\\sum_{n=${from}}^{\\infty}`;
    n.say(`יש $${tex(e)}$ במכנה, ולכן בוחרים חזקה זהה למכנה. מסמנים`, `${G}(${U})=${S}${paren(tex(expression({ ...own, polys: [{ p: [J, k], power: -1 }] }, { base: u, k, m: J })))}`);
    const slope = rationalIn([...Array<number>(from).fill(0), 1], 1, T, k, u, J - 1);
    n.say("גוזרים, ומקבלים טור הנדסי", `${G}'(${U})=${S}${paren(tex(expression(own, { base: u, k, m: J - 1 })))}=${tex(slope)}`);
    const found = integrate(slope, v);
    if (!found) throw new NoWay("לא נמצא האינטגרל של הטור ההנדסי");
    const raw = flipped(noBars(found.F, v));
    const c0 = evaluate(raw, { [v]: 0 });
    const g = Math.abs(c0) < 1e-12 ? raw : total([raw, constant(-c0)]);
    n.say(`$${G}(0)=0$, ולכן מבצעים אינטגרציה מ-0`, `${G}(${U})=\\int_{0}^{${U}}${tex(substitute(slope, v, variable(v === "t" ? "s" : "t")))}\\,d${v === "t" ? "s" : "t"}=${tex(g)}`);
    const factor = k * A;
    const lift = m - J;
    const F = times(factor, power(u, lift), g);
    parts.push(F);
    if (lift || !close(factor, 1)) n.say(lift < 0 ? `מחלקים ב-$${tex(power(u, -lift))}$` : lift > 0 ? `מכפילים ב-$${tex(power(u, lift))}$` : "כופלים בקבוע", `${S}${paren(tex(expression({ ...own, c: A, polys: [{ p: [b, 1], power: -1 }] }, { base: u, k, m })))}=${tex(F)}`);
  }
  if (!parts.length) throw new NoWay("כל האיברים הם 0");
  const F = joined(parts);
  if (parts.length > 1) n.say("מחברים את החלקים", `${sumLeft(s, u)}=${tex(F)}`);
  return { F, hole: !Number.isFinite(evaluate(F, { [v]: 0 })) };
}
const sumLeft = (s: Pick<Series, "coef" | "k" | "m" | "from">, u: Expr) => `\\sum_{n=${s.from}}^{\\infty}${paren(tex(expression(s.coef, { base: u, k: s.k, m: s.m })))}`;
const divideByT = (p: Poly): Poly => p.slice(1);
const scaledPower = (T: number, u: Expr, k: number): Expr => { const f = fraction(T); return f && Math.abs(f[1]) !== 1 ? bin("/", scaled(f[0], power(u, k)), num(f[1])) : scaled(T, power(u, k)); };
function pole(A: number, b: number): Expr {
  const [p, q] = fraction(b) ?? [b, 1];
  const f = fraction(A * q) ?? [A * q, 1];
  const e = bin("/", num(Math.abs(f[0])), f[1] === 1 ? linearExpr(q, p) : bin("*", num(f[1]), linearExpr(q, p)));
  return f[0] < 0 ? { t: "neg", a: e } : e;
}
/** c · uᵉ · (a + b): every part gets its share, so that the parts can be joined. */
function times(c: number, up: Expr, g: Expr): Expr {
  if (up.t === "num" && close(c, 1)) return g;
  const terms = termsIn(g).map((x) => {
    const sign = x.t === "neg" ? -1 : 1;
    const y = x.t === "neg" ? x.a : x;
    const f = fraction(Math.abs(c * sign * lead(y))) ?? [Math.abs(c * sign * lead(y)), 1];
    const body = bare(y);
    const over = up.t === "bin" && up.op === "/" ? up.b : null;
    const top = product([num(f[0]), ...(over || up.t === "num" ? [] : [up]), body.top]);
    const under = product([num(f[1]), ...(over ? [over] : []), body.under]);
    const e = shorter(bin("/", top, under));
    return c * sign * lead(y) < 0 ? ({ t: "neg", a: e } as Expr) : e;
  });
  return total(terms);
}
const product = (l: Expr[]) => { const x = l.filter((y) => !(y.t === "num" && y.v === 1)); return x.length ? x.reduce((a, b) => bin("*", a, b)) : num(1); };
const termsIn = (e: Expr): Expr[] => (e.t === "bin" && e.op === "+" ? [...termsIn(e.a), ...termsIn(e.b)] : e.t === "bin" && e.op === "-" ? [...termsIn(e.a), ...termsIn(e.b).map((x): Expr => (x.t === "neg" ? x.a : { t: "neg", a: x }))] : [e]);
/** The number in front of a term, and what is left of it. */
const lead = (e: Expr): number => (e.t === "num" ? e.v : e.t === "bin" && e.op === "*" ? lead(e.a) * lead(e.b) : e.t === "bin" && e.op === "/" ? lead(e.a) / lead(e.b) : e.t === "neg" ? -lead(e.a) : 1);
const bare = (e: Expr): { top: Expr; under: Expr } => {
  if (e.t === "num") return { top: num(1), under: num(1) };
  if (e.t === "neg") return bare(e.a);
  if (e.t === "bin" && e.op === "*") { const [a, b] = [bare(e.a), bare(e.b)]; return { top: product([a.top, b.top]), under: product([a.under, b.under]) }; }
  if (e.t === "bin" && e.op === "/") { const [a, b] = [bare(e.a), bare(e.b)]; return { top: product([a.top, b.under]), under: product([a.under, b.top]) }; }
  return { top: e, under: num(1) };
};
/** x²/x³ → 1/x, for powers of one letter. */
function shorter(e: Expr): Expr {
  if (e.t !== "bin" || e.op !== "/") return e;
  const flat = (x: Expr): Expr[] => (x.t === "bin" && x.op === "*" ? [...flat(x.a), ...flat(x.b)] : [x]);
  const exp = (x: Expr): [string, number] | null => (x.t === "var" ? [x.name, 1] : x.t === "bin" && x.op === "^" && x.a.t === "var" && x.b.t === "num" ? [x.a.name, x.b.v] : null);
  const [up, down] = [flat(e.a), flat(e.b)];
  const deg = (l: Expr[]) => l.reduce((s, x) => s + (exp(x)?.[1] ?? 0), 0);
  const name = [...up, ...down].map(exp).find(Boolean)?.[0];
  if (!name || !deg(up) || !deg(down)) return e;
  const d = deg(up) - deg(down);
  const rest = (l: Expr[]) => l.filter((x) => !exp(x));
  const put = d ? [power(variable(name), Math.abs(d))] : [];
  return bin("/", product([...rest(up), ...(d > 0 ? put : [])]), product([...rest(down), ...(d < 0 ? put : [])]));
}
/** Equal terms are joined: −ln(1−x) + ln(1−x)/x stays, 1 + 2 is 3. */
function joined(parts: Expr[]): Expr {
  const out: { c: number; key: string; body: { top: Expr; under: Expr } }[] = [];
  for (const x of parts.flatMap(termsIn)) {
    const body = bare(x);
    const e = shorter(bin("/", body.top, body.under));
    const key = JSON.stringify(e);
    const same = out.find((o) => o.key === key);
    if (same) same.c += lead(x); else out.push({ c: lead(x), key, body: e.t === "bin" && e.op === "/" ? { top: e.a, under: e.b } : { top: e, under: num(1) } });
  }
  const terms = out.filter((o) => Math.abs(o.c) > 1e-12).map(({ c, body }): Expr => {
    const f = fraction(Math.abs(c)) ?? [Math.abs(c), 1];
    const e = bin("/", product([num(f[0]), body.top]), product([num(f[1]), body.under]));
    return c < 0 ? { t: "neg", a: e } : e;
  });
  terms.sort((a, b) => Number(a.t === "neg") - Number(b.t === "neg"));
  return terms.length ? total(terms) : num(0);
}

/** Series with a factorial in the denominator: e^t, sin, cos and their relatives. */
function factorials({ coef, k, m, from }: Pick<Series, "coef" | "k" | "m" | "from">, v: string, n: Notes): Closed {
  const bad = new NoWay("לסכום עם עצרת כזאת אין ביטוי שמתקבל מהטורים של $e^x$, $\\sin x$ ו-$\\cos x$");
  if (coef.facts.length !== 1 || coef.facts[0].power !== -1) throw bad;
  const { a, b } = coef.facts[0];
  const { poly, poles } = splitCoef({ ...coef, facts: [] });
  if (poles.length || a > 2) throw bad;
  const u = variable(v);
  const T = coef.T;
  const S = sumLeft({ coef, k, m, from }, u);
  const missing = (list: { c: number; e: number }[]): Expr[] => list.filter((x) => Math.abs(x.c) > 1e-14).map((x) => scaled(-x.c, power(u, x.e)));
  if (a === 1) {
    const t = scaledPower(T, u, k);
    const e = bin("^", { t: "const", name: "e" }, t);
    const plain = close(T, 1) && k === 1;
    const L = plain ? v : "t";
    if (!plain) n.say("מסמנים", `t=${tex(t)}`);
    n.say("הטור הידוע", `e^{${L}}=\\sum_{n=0}^{\\infty}\\frac{${L}^{n}}{n!}`);
    // P(N − b) in falling factorials, N = n + b
    let p: Poly = poly.reduceRight<Poly>((s, c) => polyAdd(polyMul(s, [-b, 1]), [c]), [0]);
    const f: number[] = [];
    for (let i = 0; degree(p) >= 0 && i < 9; i++) {
      f.push(polyAt(p, i));
      p = trim(polyDivide(polyAdd(p, [polyAt(p, i)], -1), [-i, 1]).quotient);
    }
    const M = b === 0 ? "n" : "N";
    if (b) n.say("מזיזים את האינדקס כך שבמכנה תהיה העצרת עצמה", `N=${tex(linearExpr(1, b))}`);
    if (f.length > 1) {
      if (f.length > 2 || f[0]) {
      const falling = f.map((c, i) => (c ? `${i && c === 1 ? "" : c === -1 && i ? "-" : N(c)}${Array.from({ length: i }, (_, q) => (q ? `\\left(${M}-${q}\\right)` : M)).join("")}` : "")).filter(Boolean).reverse().join("+").replace(/\+-/g, "-");
      n.say(`מצמצמים את $${M}$ עם העצרת. לשם כך כותבים את המונה`, `${tex(fromPoly(b ? poly.reduceRight<Poly>((s, c) => polyAdd(polyMul(s, [-b, 1]), [c]), [0]) : poly, M))}=${falling}`);
      }
      n.say("כל גורם מצטמצם ומעלה את החזקה", `\\sum_{${M}=1}^{\\infty}\\frac{${M}\\,${L}^{${M}}}{${M}!}=${L}\\sum_{${M}=1}^{\\infty}\\frac{${L}^{${M}-1}}{\\left(${M}-1\\right)!}=${L}e^{${L}}`);
    }
    // t^{−b}·(Σ fᵢ tⁱ·eᵗ − what comes before)
    const parts = f.map((c, i) => ({ c: c * T ** (i - b), e: k * (i - b) + m })).filter((x) => Math.abs(x.c) > 1e-14).map((x) => { const g = scaledTerm(x.c, u, x.e, e); return g; });
    const before = missing(Array.from({ length: Math.max(0, from + b) }, (_, M0) => ({ c: valueOf({ ...coef }, M0 - b) || polyAt(poly, M0 - b) * T ** (M0 - b) / fact(M0), e: k * (M0 - b) + m })).filter((x) => Number.isFinite(x.c)));
    if (before.length) n.tell("מחסירים את האיברים שחסרים בתחילת הסכום.");
    const F = joined([...tidyExp(parts, u, e), ...before]);
    n.say("הסכום", `${S}=${tex(F)}`);
    return { F, hole: !Number.isFinite(evaluate(F, { [v]: 0 })) };
  }
  if (degree(poly) !== 0) throw bad;
  if (k % 2) throw new NoWay(`בעצרת של $2n$ צריך חזקה זוגית, כמו $${v}^{2n}$, כדי לקבל $\\sin$ או $\\cos$`);
  const w = Math.sqrt(Math.abs(T));
  const W = scaledPower(w, u, k / 2);
  const odd = ((b % 2) + 2) % 2 === 1;
  const c = Math.floor(b / 2);
  const fn = T < 0 ? (odd ? "sin" : "cos") : odd ? "sinh" : "cosh";
  const L = close(w, 1) && k === 2 ? v : "t";
  if (L === "t") n.say("מסמנים", `t=${tex(W)}`);
  n.say("הטור הידוע", `\\${fn} ${L}=\\sum_{n=0}^{\\infty}\\frac{${T < 0 ? r`\left(-1\right)^{n}` : ""}${L}^{${odd ? "2n+1" : "2n"}}}{\\left(${odd ? "2n+1" : "2n"}\\right)!}`);
  // N = n + c
  const sign = T < 0 && c % 2 ? -1 : 1;
  const front = sign * poly[0] * w ** -b;
  const exp = m - (k / 2) * b;
  if (c) n.say("מזיזים את האינדקס", `N=${tex(linearExpr(1, c))}`);
  const before = missing(Array.from({ length: Math.max(0, from + c) }, (_, M0) => ({ c: front * (T < 0 && M0 % 2 ? -1 : 1) * w ** (2 * M0 + Number(odd)) / fact(2 * M0 + Number(odd)), e: exp + (k / 2) * (2 * M0 + Number(odd)) })));
  if (before.length) n.tell("מחסירים את האיברים שחסרים בתחילת הסכום.");
  const F = joined([scaledTerm(front, u, exp, call(fn, W)), ...before]);
  n.say("הסכום", `${S}=${tex(F)}`);
  return { F, hole: !Number.isFinite(evaluate(F, { [v]: 0 })) };
}
const fact = (n: number): number => (n < 2 ? 1 : n * fact(n - 1));
function scaledTerm(c: number, u: Expr, e: number, body: Expr): Expr {
  const f = fraction(Math.abs(c), 1e5);
  const [top, under] = f ? [num(f[0]), num(f[1])] : [constant(Math.abs(c)), num(1)];
  const x = bin("/", product([top, ...(e > 0 ? [power(u, e)] : []), body]), product([under, ...(e < 0 ? [power(u, -e)] : [])]));
  return c < 0 ? { t: "neg", a: x } : x;
}
/** (x² + x)e^x and not x²e^x + xe^x. */
function tidyExp(parts: Expr[], u: Expr, e: Expr): Expr[] {
  if (parts.length < 2) return parts;
  const inside = parts.map((p) => { const s = p.t === "neg" ? -1 : 1; const { top, under } = bare(p); return { c: lead(p), s, top: dropFactor(top, e), under }; });
  if (inside.some((x) => x.under.t !== "num")) return parts;
  void u;
  return [bin("*", total(inside.map((x) => scaled(x.c, x.top)).reverse()), e)];
}
/** 3 − (x − 2) is 5 − x. */
export const inX = (e: Expr, v: string): Expr => {
  if (e.t === "neg") return { t: "neg", a: inX(e.a, v) };
  if (e.t === "call") return call(e.fn, ...e.args.map((x) => inX(x, v)));
  if (e.t !== "bin") return e;
  if (e.op === "+" || e.op === "-") { const p = toPoly(e, v); if (p && degree(p) === 1) return polyIn(p, variable(v)); }
  return bin(e.op, inX(e.a, v), inX(e.b, v));
};
const dropFactor = (e: Expr, f: Expr): Expr => (JSON.stringify(e) === JSON.stringify(f) ? num(1) : e.t === "bin" && e.op === "*" ? product([dropFactor(e.a, f), dropFactor(e.b, f)]) : e);

const verifiedSum = (s: Series, F: Expr, v: string, rho: number) => [0.31, -0.47, 0.72, -0.8].every((q) => {
  const u = q * Math.min(rho, 3);
  const [a, b] = [sumAt(s, u), evaluate(F, { [v]: u })];
  return a !== null && Math.abs(a - b) < 1e-7 * (1 + Math.abs(a));
});

export interface SumAnswer extends Answer { F: Expr | null; series: Series }
/** The sum of a power series in x. */
export function sumOf(s: Series): SumAnswer {
  const n = new Notes();
  const d = domain(s);
  if (d.R === 0) throw new NoWay("הטור מתכנס רק במרכז, ולכן אין סכום לחשב");
  const plain = s.alpha === 1 && s.beta === 0;
  const S = sumTex(s);
  if (!plain) n.say("מסמנים", `t=${tex(baseOf(s))}`);
  const v = plain ? "x" : "y";
  if (!plain) n.steps[0] = { why: "מסמנים", latex: `y=${tex(baseOf(s))}` };
  const { F, hole } = closed(s, v, n);
  const back = plain ? F : inX(substitute(F, "y", baseOf(s)), "x");
  if (!plain) n.say("חוזרים ל-$x$", `${S}=${tex(back)}`);
  const place = d.R === Infinity ? r`x\in\mathbb{R}` : `x\\in${d.answer}`;
  const ends = d.ends.some((e) => e.verdict !== "diverges");
  n.say("התשובה, בתחום ההתכנסות של הטור", `${S}=${tex(back)},\\qquad ${place}`);
  if (ends) n.tell(`בקצה שבו הטור מתכנס הנוסחה נכונה לפי משפט אבל${d.ends.some((e) => e.verdict !== "diverges" && !Number.isFinite(evaluate(back, { x: e.x }))) ? ", כגבול" : ""}.`);
  if (hole) n.tell(`ב-$x=${N(d.center)}$ יש 0 במכנה של הנוסחה, ושם הסכום מתקבל ישר מהטור: $${N(s.k * s.from + s.m === 0 ? valueOf(s.coef, s.from) : 0)}$.`);
  const rho = d.R === Infinity ? 1.5 : d.R * Math.abs(s.alpha);
  return { question: `חשבו את הסכום $${S}$.`, steps: n.steps, answer: tex(back), verified: d.verified && verifiedSum(s, F, v, rho), F: back, series: s };
}

/** Σ n/2ⁿ: the power series that has these numbers at one x. */
export function numberSum(latex: string, start: number): Answer {
  const s0 = readSeries(latex, start, { numbers: true });
  if (s0.k || s0.m) throw new NoWay("בשאלה הזאת הטור הוא של מספרים, בלי $x$");
  const a = s0.coef;
  const n = new Notes();
  const S = `\\sum_{n=${s0.from}}^{\\infty}${paren(tex(expression(a)))}`;
  const q = a.T;
  const factorial = a.facts.length > 0;
  if (!factorial && Math.abs(q) > 1 + 1e-12) throw new NoWay("הטור מתבדר: האיבר הכללי לא שואף ל-0");
  const verdict = analyseSeries(expression(a), s0.from).verdict;
  if (verdict === "diverges") throw new NoWay("הטור מתבדר, ולכן אין לו סכום");
  const { poles } = factorial ? { poles: [] } : splitCoef(a);
  if (!factorial && close(q, 1)) throw new NoWay(poles.length > 1 ? "זה טור טלסקופי: מפרקים לשברים חלקיים והאיברים מצטמצמים. לא צריך טור חזקות" : "אין בטור מספר בחזקת $n$ שאפשר להחליף ב-$x$");
  // the denominators 2n + 1 ask for x^{2n+1}
  const D = poles.map((p) => (fraction(p.b) ?? [0, 0])[1]);
  const k = factorial ? (a.facts[0].a === 2 ? 2 : 1) : D.length && D.every((x) => x === D[0]) && D[0] > 1 ? D[0] : 1;
  const sign = q < 0 && k % 2 === 0 ? -1 : 1;
  const x0 = k === 1 ? q : Math.sign(q) * sign * Math.abs(q) ** (1 / k);
  const m = factorial && k === 2 ? (((a.facts[0].b % 2) + 2) % 2) : k > 1 ? Math.max(0, Math.round(k * poles[0].b)) : 0;
  const coef: Coef = { ...a, T: sign };
  const s: Series = { coef, k, m, alpha: 1, beta: 0, from: s0.from };
  n.say(`מחליפים את המספר שבחזקת $n$ ב-$x$. מתבוננים בטור החזקות`, `f(x)=${sumTex(s)}`);
  n.say(m && !close(x0, 1) ? `הטור שלנו מתקבל ב-$x=${N(x0)}$, אחרי חילוק ב-$x${m > 1 ? `^{${m}}` : ""}$` : "הטור שלנו מתקבל בהצבה", `${S}=${m && !close(x0, 1) ? `\\frac{f\\left(${N(x0)}\\right)}{${m > 1 || x0 < 0 ? `\\left(${N(x0)}\\right)${m > 1 ? `^{${m}}` : ""}` : N(x0)}}` : `f\\left(${N(x0)}\\right)`}`);
  const { F } = closed(s, "x", n);
  const edge = !factorial && close(Math.abs(x0), 1);
  const x0E = constant(x0);
  if (edge) n.tell(`$x=${N(x0)}$ הוא קצה של תחום ההתכנסות. הטור מתכנס שם (לייבניץ), ולכן לפי משפט אבל מותר להציב בנוסחה.`);
  else n.tell(factorial ? "הטור מתכנס לכל $x$, ולכן מותר להציב." : `$|x|=${N(Math.abs(x0))}<1$, בתוך תחום ההתכנסות, ולכן מותר להציב.`);
  const value = evaluate(F, { x: x0 }) / x0 ** m;
  const put = substitute(F, "x", x0E);
  const nice = close(value, evaluate(constant(value), {})) && !/\d\.\d{3}/.test(tex(constant(value))) ? constant(value) : (exactly(value, [put]) ?? null);
  const shown = nice ? `=${tex(nice)}` : `=${m && !close(x0, 1) ? `${N(1 / x0 ** m)}\\left(${tex(put)}\\right)` : tex(put)}\\approx ${Number(value.toFixed(4))}`;
  n.say("מציבים", `${S}${nice && !m ? `=f\\left(${N(x0)}\\right)` : ""}${shown}`);
  let direct = 0;
  let last = 0;
  for (let i = s0.from; i < s0.from + 60000; i++) { const t = valueOf(a, i); direct += t; last = t; if (Math.abs(t) < 1e-17) break; }
  // an alternating series is settled by half of its last term
  if (edge) direct -= last / 2;
  return { question: `חשבו את הסכום $${S}$ בעזרת טור חזקות.`, steps: n.steps, answer: `${S}${shown}`, verified: Math.abs(direct - value) < (edge ? 1e-5 : 1e-8) * (1 + Math.abs(value)) };
}
