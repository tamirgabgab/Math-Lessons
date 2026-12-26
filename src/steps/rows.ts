import { collect, factorsOf } from "../analysis/factors";
import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { expand } from "../analysis/simplify";
import { bin, call, evaluate, num, type Expr } from "../investigate/expr";
import { close, fraction, gcd, Notes, parts, tex } from "./common";
import { baseOf, constantBase, exponentOf, isLog, isPower, logBase, logInside, powerIn, simplestBase, tidyConstant } from "./equation";

/** One equation of a system, with powers or logarithms, as an equation without them. */
type Pair = [Expr, Expr];
const flat = (e: Expr) => collect(total(expand(e)), true);
const product = (list: readonly Expr[]) => (list.length ? list.reduce((a, b) => bin("*", a, b)) : num(1));

export const holdsPowers = ([L, R]: Pair) => parts(bin("-", L, R), (x) => isPower(x) || isLog(x)).length > 0;

/** null when the equation isn't one power against another, or logarithms of one base. `which` is its name: "ראשונה". */
export const plainRow = (pair: Pair, which: string, notes: Notes): Pair | null => notes.attempt(() => equalPowers(pair, which, notes) ?? oneLog(pair, which, notes));

/** 2ˣ·4ʸ = 32 is 2^(x+2y) = 2⁵, so x + 2y = 5. */
function equalPowers([L, R]: Pair, which: string, notes: Notes): Pair | null {
  const terms = termsOf(flat(bin("-", L, R))).map((t) => factorsOf(t));
  if (terms.length !== 2 || !terms.every((t) => t.items.every((i) => isPower(i.base))) || terms[0].c * terms[1].c >= 0) return null;
  const [p, q] = terms[0].c > 0 ? terms : [terms[1], terms[0]];
  const shift = -q.c / p.c;
  const base = simplestBase([...[p, q].flatMap((t) => t.items.map((i) => evaluate(baseOf(i.base), {}))), ...(close(shift, 1) ? [] : [shift])]);
  if (!base) return null;
  const power = (items: typeof p.items) => total(items.map((i) => {
    const [n, d] = powerIn(evaluate(baseOf(i.base), {}), base)!;
    return scaled((n / d) * i.power, exponentOf(i.base));
  }));
  const [n, d] = close(shift, 1) ? [0, 1] : powerIn(shift, base)!;
  const [f, g] = [flat(power(p.items)), flat(total([power(q.items), constant(n / d)]))];
  const b = tex(constantBase(base));
  notes.say(`כותבים את שני האגפים של המשוואה ה${which} כחזקה של $${b}$`, `${b}^{${tex(f)}}=${b}^{${tex(g)}}`);
  notes.say("הבסיסים שווים, ולכן גם המעריכים שווים", `${tex(f)}=${tex(g)}`);
  return [f, g];
}

/** ln x + ln y = 2 is xy = e². */
function oneLog([L, R]: Pair, which: string, notes: Notes): Pair | null {
  const read = termsOf(bin("-", L, R)).map((t) => {
    if (!hasVariable(t)) return { c: evaluate(t, {}), log: null };
    const f = factorsOf(t);
    return f.items.length === 1 && f.items[0].power === 1 && isLog(f.items[0].base) ? { c: f.c, log: f.items[0].base } : null;
  });
  const all = read.flatMap((x) => (x ? [x] : []));
  const logs = all.flatMap((x) => (x.log ? [{ c: x.c, log: x.log }] : []));
  if (all.length < read.length || !logs.length || logs.some((x) => hasVariable(logBase(x.log)))) return null;
  const bases = [...new Set(logs.map((x) => evaluate(logBase(x.log), {})))];
  const base = bases.length === 1 ? bases[0] : simplestBase(bases);
  if (!base || base <= 0) return null;
  let items = logs.map((x) => ({ c: (x.c * Math.log(base)) / Math.log(evaluate(logBase(x.log), {})), f: logInside(x.log) }));
  let k = -all.reduce((s, x) => s + (x.log ? 0 : x.c), 0);
  const scale = items.map((i) => fraction(i.c, 24)).reduce<number | null>((m, f) => (m && f ? (m * f[1]) / gcd(m, f[1]) : null), 1);
  if (!scale) return null;
  const shared = items.map((i) => Math.round(i.c * scale)).reduce(gcd, 0);
  const factor = (scale / shared) * (items.every((i) => i.c < 0) || (items[0].c < 0 && Math.abs(k) < 1e-12) ? -1 : 1);
  items = items.map((i) => ({ ...i, c: Math.round(i.c * factor) }));
  k *= factor;
  const B = constantBase(base);
  const log = (x: Expr): Expr => (Math.abs(base - Math.E) < 1e-12 ? call("ln", x) : base === 10 && logs.some((l) => l.log.t === "call" && l.log.fn === "lg") ? call("lg", x) : call("log", B, x));
  const side = (sign: number) => product(items.filter((i) => i.c * sign > 0).map(({ f, c }) => (Math.abs(c) === 1 ? f : bin("^", f, num(Math.abs(c))))));
  const [top, bottom] = [side(1), side(-1)];
  const single = !hasVariable(bottom);
  if (Math.abs(k) < 1e-12 && !single) {
    notes.say(`חוקי הלוגריתמים במשוואה ה${which}`, `${tex(log(top))}=${tex(log(bottom))}`);
    notes.say("הלוגריתמים שווים, ולכן גם מה שבתוכם שווה", `${tex(top)}=${tex(bottom)}`);
    return [top, bottom];
  }
  const inside = single ? top : bin("/", top, bottom);
  if (items.length > 1 || bases.length > 1 || Math.abs(items[0].c) > 1) notes.say(`חוקי הלוגריתמים במשוואה ה${which}: ${single ? "סכום הוא לוגריתם של מכפלה" : "הפרש הוא לוגריתם של מנה"}`, `${tex(log(inside))}=${tex(constant(k))}`);
  const value = fraction(base ** k, 400) ? tidyConstant(bin("^", B, constant(k))) : Math.abs(k - 1) < 1e-12 ? B : bin("^", B, constant(k));
  notes.say("לפי ההגדרה: $\\log_a b=c$ פירושו $b=a^c$", `${tex(inside)}=${tex(value)}`);
  if (single) return [top, value];
  const right = flat(bin("*", value, bottom));
  notes.say("כופלים במכנה", `${tex(top)}=${tex(right)}`);
  return [top, right];
}
