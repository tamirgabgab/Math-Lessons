import { factorsOf } from "../analysis/factors";
import { integrate } from "../analysis/integrate";
import { constant, scaled, termsOf, total } from "../analysis/poly";
import { bin, call, evaluate, num, variable, type Expr } from "../investigate/expr";
import { isLong, isSum, NoWay, parts, replacePart, rounded } from "../steps/common";
import { derivativeOf } from "../steps/derivative";
import { rootsOf } from "../steps/equation";
import { namesOf } from "../steps/formula";
import { byLikelyUnknown } from "../solve/latexToGgb";
import { readOperation, readRelation, type Operation, type Rel, type Relation, type Side, type Typed } from "./read";
import { Engine, envs, sameValue, tex } from "./tidy";

/** The same operation on all the sides of an equation, as it is written on a board. */
export interface Outcome {
  /** What is written after a bar beside the original equation. Empty when a new equation came out of several. */
  mark: string;
  /** The line under it. */
  next: string;
  /** How it came out of numbered equations: (1)-2·(2). */
  from?: string;
  /** For the teacher only, beside the typing. */
  notes: string[];
}

const r = String.raw;
const FLIP: Record<Rel, Rel> = { "=": "=", "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le ", "\\ne ": "\\ne " };
const wrap = (e: Expr) => (isSum(e) || e.t === "neg" || (e.t === "num" && e.v < 0) ? r`\left(${tex(e)}\right)` : tex(e));
const ZERO = num(0);
const only = (name: string) => /^[a-zA-Zα-ω]$/.test(name);
const isNil = (e: Expr) => !namesOf(e).length && Math.abs(evaluate(e, {})) < 1e-12;
const numberIn = (e: Expr) => (namesOf(e).length ? null : evaluate(e, {}));

export function writeSide({ e, pm }: Side): string {
  if (!pm) return tex(e);
  const p = pm.t === "neg" ? pm.a : pm.t === "num" && pm.v < 0 ? num(-pm.v) : pm;
  if (e.t === "bin" && p.t === "bin" && e.op === "/" && p.op === "/" && tex(e.b) === tex(p.b)) return r`\frac{${writeSide({ e: e.a, pm: p.a })}}{${tex(e.b)}}`;
  return `${isNil(e) ? "" : tex(e)}\\pm ${wrap(p)}`;
}
export const writeRelation = ({ sides, rels }: Relation) => sides.map((s, i) => writeSide(s) + (rels[i] ?? "")).join("");

// ---------- signs ----------

/** The sign of an expression for every value of its letters, and whether it may also be zero. null: it changes. */
export function signOf(e: Expr): { s: 1 | -1; zero: boolean } | null {
  const c = numberIn(e);
  if (c !== null) return Number.isFinite(c) && Math.abs(c) > 1e-12 ? { s: c > 0 ? 1 : -1, zero: false } : null;
  if (e.t === "neg") {
    const a = signOf(e.a);
    return a && { s: -a.s as 1 | -1, zero: a.zero };
  }
  if (e.t === "call") return e.fn === "exp" || e.fn === "cosh" ? { s: 1, zero: false } : e.fn === "abs" || e.fn === "sqrt" ? { s: 1, zero: true } : null;
  if (e.t !== "bin") return null;
  if (e.op === "^") {
    const n = numberIn(e.b);
    const a = signOf(e.a);
    if (a && !a.zero && a.s === 1) return a;
    if (n !== null && Number.isInteger(n)) return n % 2 === 0 ? { s: 1, zero: !a || a.zero } : a;
    return a?.s === 1 ? a : null;
  }
  const [a, b] = [signOf(e.a), signOf(e.b)];
  if (e.op === "*" || e.op === "/") return a && b && { s: (a.s * b.s) as 1 | -1, zero: a.zero || b.zero };
  const right = b && e.op === "-" ? { s: -b.s as 1 | -1, zero: b.zero } : b;
  return a && right && a.s === right.s ? { s: a.s, zero: a.zero && right.zero } : null;
}

// ---------- where something is zero ----------

/** x = 0 or x = 1: the values where an expression is zero. null when they depend on other letters. */
function zerosOf(by: Expr): { v: string; at: { latex: string; value: number }[] } | null {
  const names = namesOf(by);
  if (names.length !== 1 || !only(names[0])) return null;
  const v = names[0];
  try {
    const found = rootsOf(by, v);
    return found && { v, at: found.map((x) => ({ latex: tex(x.expr), value: x.value })) };
  } catch {
    return null;
  }
}
/** x ≠ 0, or nothing when it's never zero. */
export function notZero(by: Expr): string[] {
  if (!namesOf(by).length) return [];
  const sign = signOf(by);
  if (sign && !sign.zero) return [];
  const zeros = zerosOf(by);
  if (zeros) return zeros.at.map((z) => r`${tex(variable(zeros.v))}\ne ${z.latex}`);
  const { items } = factorsOf(by);
  return items
    .filter((i) => i.power > 0 && !(signOf(i.base) && !signOf(i.base)!.zero))
    .map(({ base }) => {
      // a − b ≠ 0 is a ≠ b
      const [a, b, ...more] = termsOf(base);
      if (b && !more.length && a.t === "var") return r`${tex(a)}\ne ${tex(scaled(-1, b))}`;
      return r`${tex(base)}\ne 0`;
    });
}
/** x + 1 > 0 is x > −1. */
function above(e: Expr): string {
  const names = namesOf(e);
  if (names.length === 1) {
    const f = (x: number) => evaluate(e, { [names[0]]: x });
    const [b, a] = [f(0), f(1) - f(0)];
    if (a && Math.abs(f(2.7) - b - 2.7 * a) < 1e-9) return `${tex(variable(names[0]))}${a > 0 ? ">" : "<"}${tex(constant(-b / a))}`;
  }
  return `${tex(e)}>0`;
}
const withConditions = (line: string, conditions: readonly string[]) => [line, ...new Set(conditions)].join(r`,\ \ `);

// ---------- each operation ----------

/** What the sign of the multiplier does to an inequality. */
function turned(rels: readonly Rel[], by: Expr, typed: Typed["sign"]): { rels: Rel[]; flipped: boolean; given: string | null } {
  if (rels.every((x) => x === "=" || x === "\\ne ")) return { rels: [...rels], flipped: false, given: null };
  let s = signOf(by);
  let given: string | null = null;
  if ((!s || s.zero) && typed) {
    const same = sameValue(typed.of, by);
    if (!same && !signOf(bin("/", by, typed.of))) {
      const k = numberIn(new Engine([by, typed.of]).tidy(bin("/", by, typed.of)));
      if (k === null || !k) throw new NoWay(`התנאי צריך להיות על $${tex(by)}$, הביטוי שבו כופלים או מחלקים`);
      s = { s: (Math.sign(k) * (typed.positive ? 1 : -1)) as 1 | -1, zero: false };
    } else s = { s: typed.positive ? 1 : -1, zero: false };
    given = `${tex(typed.of)}${typed.positive ? ">" : "<"}0`;
  }
  if (!s) {
    const t = tex(by);
    throw new NoWay(`הסימן של $${t}$ לא ידוע, ולכן לא ידוע אם אי־השוויון מתהפך. אפשר להוסיף תנאי: ", ${plainName(by)}>0" או ", ${plainName(by)}<0"`);
  }
  return { rels: s.s < 0 ? rels.map((x) => FLIP[x]) : [...rels], flipped: s.s < 0, given };
}
const plainName = (e: Expr) => tex(e).replace(/\\left|\\right|[{}\\]/g, "");

function scaleAll(rel: Relation, by: Expr, over: boolean, typed: Typed["sign"]): Outcome {
  if (isNil(by)) throw new NoWay(over ? "אי אפשר לחלק באפס" : "כפל באפס נותן 0=0, והמשוואה הולכת לאיבוד");
  const E = new Engine([...rel.sides.flatMap((s) => (s.pm ? [s.e, s.pm] : [s.e])), by]);
  const { rels, flipped, given } = turned(rel.rels, by, typed);
  const sides = rel.sides.map(({ e, pm }): Side => ({ e: E.scale(e, by, over), pm: pm && E.scale(pm, by, over) }));
  const notes: string[] = [];
  const conditions: string[] = [];
  if (flipped) notes.push(`${over ? "חילוק" : "כפל"} ${namesOf(by).length ? "בביטוי" : "במספר"} שלילי: הסימן התהפך`);
  if (flipped && sides.length > 2) {
    // 2 > x > −3 is read from the small side: −3 < x < 2
    sides.reverse();
    rels.reverse().forEach((x, i) => (rels[i] = FLIP[x]));
    notes.push("אחרי ההיפוך האגפים נכתבו שוב מהקטן לגדול");
  }
  if (given) conditions.push(given);
  else if (namesOf(by).length) {
    const zeros = zerosOf(by);
    const at = (e: Expr, x: number) => evaluate(e, { [zeros!.v]: x });
    const single = zeros && rel.sides.every((s) => namesOf(s.e).every((n) => n === zeros.v) && !s.pm);
    if (over) {
      const all = notZero(by);
      conditions.push(...all);
      if (all.length) {
        const lost = single && rel.rels.every((x) => x === "=") ? zeros.at.filter((z) => rel.sides.every((s) => Math.abs(at(s.e, z.value)) < 1e-9)) : null;
        if (!lost) notes.push(`מותר לחלק רק אם $${all.join(r`,\ `)}$. את המקרה השני בודקים בנפרד`);
        else if (lost.length) notes.push(`$${lost.map((z) => `${zeros!.v}=${z.latex}`).join(r`,\ `)}$ ${lost.length > 1 ? "הם פתרונות" : "הוא פתרון"} של המשוואה, ובחילוק ${lost.length > 1 ? "הם הולכים" : "הוא הולך"} לאיבוד. כדאי לכתוב ${lost.length > 1 ? "אותם" : "אותו"} בנפרד, או להוציא גורם משותף`);
      }
    } else if (parts(bin("+", ZERO, rel.sides.map((s) => s.e).reduce((a, b) => bin("+", a, b))), (x) => x.t === "bin" && x.op === "/" && namesOf(x.b).length > 0).length) {
      // what was a denominator has to stay different from zero
      conditions.push(...notZero(by));
    } else if (notZero(by).length) notes.push(`$${tex(by)}$ יכול להיות אפס, ולכן הכפל יכול להוסיף פתרון. בודקים בסוף במשוואה המקורית`);
  }
  return { mark: `${over ? ":" : r`\cdot `}${wrap(by)}`, next: withConditions(writeRelation({ sides, rels }), conditions), notes };
}

/** A when e = Aⁿ, for the root of a square. */
function rootOf(e: Expr, n: number): Expr | null {
  if (e.t === "bin" && e.op === "^") {
    const k = numberIn(e.b);
    if (k !== null && Number.isInteger(k / n)) return k === n ? e.a : bin("^", e.a, num(k / n));
  }
  if (!namesOf(e).length) return null;
  const { c, items } = factorsOf(e);
  const k = Math.abs(c) ** (1 / n) * (c < 0 && n % 2 ? -1 : 1);
  if ((c < 0 && n % 2 === 0) || Math.abs(k * 60 - Math.round(k * 60)) > 1e-9 || !items.length || items.some((i) => !Number.isInteger(i.power / n) || i.power < 0)) {
    return complete(e, n);
  }
  return items.map((i) => (i.power === n ? i.base : bin("^", i.base, num(i.power / n)))).reduce((a, b) => (isNil(bin("-", a, num(1))) ? b : bin("*", a, b)), constant(k));
}
/** x² − 6x + 9 is (x − 3)². */
function complete(e: Expr, n: number): Expr | null {
  if (n !== 2) return null;
  const names = byLikelyUnknown(namesOf(e));
  for (const v of names) {
    const f = (x: number) => evaluate(e, Object.fromEntries(names.map((m) => [m, m === v ? x : 0])));
    const [c, a2, b] = [f(0), f(1) + f(-1) - 2 * f(0), (f(1) - f(-1)) / 2];
    const a = a2 / 2;
    if (!(a > 0) || c < 0) continue;
    const out = total([scaled(Math.sqrt(a), variable(v)), constant(b / (2 * Math.sqrt(a)))]);
    if (names.length === 1 && Number.isInteger(Math.sqrt(a)) && sameValue(bin("^", out, num(2)), e)) return out;
  }
  return null;
}

function root(rel: Relation, n: number): Outcome {
  const mark = n === 2 ? r`\sqrt{\ \ }` : r`\sqrt[${n}]{\ \ }`;
  if (rel.sides.some((s) => s.pm)) throw new NoWay("כאן יש כבר ±, ואי אפשר להוציא שוב שורש");
  const E = new Engine(rel.sides.map((s) => s.e));
  const plain = (e: Expr): Expr => {
    const c = numberIn(e);
    const k = c === null ? 0 : Math.sign(c) * Math.abs(c) ** (1 / n);
    if (c !== null && Math.abs(k - Math.round(k)) < 1e-12) return num(Math.round(k));
    const inner = rootOf(e, n);
    if (inner) return inner;
    if (n === 2) return E.tidy(call("sqrt", e));
    if (c !== null && c < 0) return { t: "neg", a: call("nroot", num(-c), num(n)) };
    return n === 3 ? call("cbrt", e) : call("nroot", e, num(n));
  };
  if (n % 2) return { mark, next: writeRelation({ sides: rel.sides.map((s) => ({ e: plain(s.e), pm: null })), rels: rel.rels }), notes: [] };
  if (rel.sides.some((s) => signOf(s.e)?.s === -1 && !signOf(s.e)!.zero)) throw new NoWay(rel.rels[0] === "=" ? "אגף אחד שלילי, ולכן אין לו שורש ולמשוואה אין פתרון" : "אגף אחד שלילי, ולכן אי אפשר להוציא שורש");
  const power = (e: Expr) => namesOf(e).length > 0 && rootOf(e, n) !== null;
  const bars = (e: Expr): Expr => { const a = plain(e); return !power(e) || signOf(a)?.s === 1 ? a : call("abs", a); };
  if (rel.rels.some((x) => x !== "=")) {
    const next = writeRelation({ sides: rel.sides.map((s) => ({ e: bars(s.e), pm: null })), rels: rel.rels });
    return { mark, next, notes: next.includes("|") ? [r`$\sqrt{A^{2}}=|A|$, ולכן כאן יש ערך מוחלט ולא ±`] : [] };
  }
  if (rel.sides.length > 2) throw new NoWay("אפשר להוציא שורש כשיש שני אגפים");
  const [a, b] = rel.sides.map((s) => s.e);
  const [pa, pb] = [power(a), power(b)];
  if (!pa && !pb) return { mark, next: writeRelation({ sides: [{ e: plain(a), pm: null }, { e: plain(b), pm: null }], rels: ["="] }), notes: ["שני האגפים צריכים להיות אי־שליליים"] };
  const both = (e: Expr): Side => (isNil(e) ? { e: ZERO, pm: null } : { e: ZERO, pm: plain(e) });
  const sides: Side[] = pa ? [{ e: plain(a), pm: null }, both(b)] : [both(a), { e: plain(b), pm: null }];
  const known = signOf(pa ? plain(a) : plain(b))?.s === 1;
  if (known) return { mark, next: writeRelation({ sides: [{ e: plain(a), pm: null }, { e: plain(b), pm: null }], rels: ["="] }), notes: [] };
  return { mark, next: writeRelation({ sides, rels: ["="] }), notes: sides.some((s) => s.pm) ? ["שורש של ריבוע: לא לשכוח את ±, כלומר שתי אפשרויות"] : [] };
}

function power(rel: Relation, n: number): Outcome {
  if (n < 2 || n > 6) throw new NoWay("אפשר להעלות בחזקה מ-2 עד 6");
  const E = new Engine(rel.sides.flatMap((s) => (s.pm ? [s.e, s.pm] : [s.e])));
  const notes: string[] = [];
  if (n % 2 === 0) {
    const nonneg = rel.sides.every((s) => !s.pm && (isNil(s.e) || signOf(s.e)?.s === 1));
    if (rel.rels.some((x) => x !== "=") && !nonneg) throw new NoWay("אי־שוויון מעלים בחזקה זוגית רק כששני האגפים לא שליליים");
    if (!nonneg) notes.push("העלאה בריבוע יכולה להוסיף פתרון: בודקים כל פתרון במשוואה המקורית");
  }
  const one = ({ e, pm }: Side): Side => {
    if (pm && (!isNil(e) || n % 2)) throw new NoWay("כאן יש ± עם עוד איבר. קודם מבודדים את השורש");
    return { e: E.tidy(raised(pm ?? e, n)), pm: null };
  };
  return { mark: r`(\ \ )^{${n}}`, next: writeRelation({ sides: rel.sides.map(one), rels: rel.rels }), notes };
}
const raised = (e: Expr, n: number): Expr => {
  if (e.t === "call" && e.fn === "sqrt") return n === 2 ? e.args[0] : n % 2 === 0 ? bin("^", e.args[0], num(n / 2)) : bin("^", e, num(n));
  if ((e.t === "call" && e.fn === "cbrt" && n === 3) || (e.t === "call" && e.fn === "nroot" && numberIn(e.args[1]) === n)) return e.args[0];
  if (e.t === "call" && e.fn === "abs" && n % 2 === 0) return bin("^", e.args[0], num(n));
  if (e.t === "bin" && (e.op === "*" || e.op === "/")) return bin(e.op, raised(e.a, n), raised(e.b, n));
  return bin("^", e, num(n));
};

const isE = (e: Expr) => e.t === "const" && e.name === "e";
/** The logarithm in this base of one side, with the exponents taken down. */
function logOf(e: Expr, base: number | "e", E: Engine): Expr {
  const own = (x: Expr): Expr => {
    const c = numberIn(x);
    if (c !== null) {
      const k = base === "e" ? Math.log(c) : Math.log(c) / Math.log(base);
      if (Math.abs(k - Math.round(k)) < 1e-12) return num(Math.round(k));
    }
    return base === "e" ? call("ln", x) : base === 10 ? call("lg", x) : call("log", num(base), x);
  };
  const split = (x: Expr): Expr[] => {
    if (x.t === "bin" && x.op === "*") return [...split(x.a), ...split(x.b)];
    if (x.t === "bin" && x.op === "/") return [...split(x.a), ...split(x.b).map((t) => scaled(-1, t))];
    if (x.t === "call" && x.fn === "exp") return split(bin("^", { t: "const", name: "e" }, x.args[0]));
    if (x.t === "bin" && x.op === "^" && (isE(x.a) || namesOf(x.b).length)) {
      const l = isE(x.a) && base === "e" ? num(1) : own(x.a);
      const plain = !isSum(x.b) && !namesOf(l).length && l.t === "call";
      return [plain ? bin("*", x.b, l) : E.scale(x.b, l, false)];
    }
    return [own(x)];
  };
  // the logarithm of a product is opened only when an exponent comes down
  const down = parts(e, (x) => (x.t === "bin" && x.op === "^" && (isE(x.a) || namesOf(x.b).length > 0)) || (x.t === "call" && x.fn === "exp")).length > 0 && !isSum(e);
  return down ? E.sum(split(e)) : own(e);
}
function logarithm(rel: Relation, base: number | "e"): Outcome {
  if (base !== "e" && (base <= 0 || base === 1)) throw new NoWay("הבסיס של לוגריתם חיובי ושונה מ-1");
  if (rel.sides.some((s) => s.pm)) throw new NoWay("קודם מפרידים לשתי האפשרויות של ±");
  const conditions: string[] = [];
  for (const { e } of rel.sides) {
    const c = numberIn(e);
    if (c !== null && c <= 0) throw new NoWay(`לוגריתם קיים רק למספר חיובי, ובאגף אחד יש $${tex(e)}$`);
    if (c === null) {
      const s = signOf(e);
      if (s?.s === -1) throw new NoWay("אגף אחד שלילי, ואין לו לוגריתם");
      if (!s || s.zero) conditions.push(...(s ? notZero(e) : [above(e)]));
    }
  }
  // a side that equals a positive number is positive
  if (rel.rels.every((x) => x === "=") && rel.sides.some((s) => { const x = signOf(s.e); return x?.s === 1 && !x.zero; })) conditions.length = 0;
  const E = new Engine(rel.sides.map((s) => s.e));
  const small = base !== "e" && base < 1;
  const next = writeRelation({ sides: rel.sides.map((s) => ({ e: logOf(s.e, base, E), pm: null })), rels: small ? rel.rels.map((x) => FLIP[x]) : rel.rels });
  return { mark: base === "e" ? r`\ln` : base === 10 ? r`\log` : r`\log_{${base}}`, next: withConditions(next, conditions), notes: small ? ["הבסיס קטן מ-1: הסימן התהפך"] : [] };
}

const LOGS = (e: Expr): { base: number | "e"; of: Expr } | null =>
  e.t !== "call" ? null : e.fn === "ln" ? { base: "e", of: e.args[0] } : e.fn === "lg" ? { base: 10, of: e.args[0] } : e.fn === "log" ? (e.args.length === 1 ? { base: "e", of: e.args[0] } : { base: evaluate(e.args[0], {}), of: e.args[1] }) : null;
/** baseᵉ, where a logarithm in the same base goes away. */
function expOf(e: Expr, base: number | "e", E: Engine): Expr {
  const B: Expr = base === "e" ? { t: "const", name: "e" } : num(base);
  const out: Expr[] = [];
  const left: Expr[] = [];
  for (const t of termsOf(e)) {
    const { c, items } = factorsOf(t);
    const log = items.length === 1 && items[0].power === 1 ? LOGS(items[0].base) : null;
    const plain = !items.length ? LOGS(t.t === "neg" ? t.a : t) : null; // ln 2 is a number, but it's written ln 2
    if (log && log.base === base) out.push(c === 1 ? log.of : c === -1 ? bin("/", num(1), log.of) : bin("^", log.of, constant(c)));
    else if (plain && plain.base === base) out.push(t.t === "neg" ? bin("/", num(1), plain.of) : plain.of);
    else left.push(t);
  }
  if (left.length || !out.length) {
    const rest = total(left);
    const c = numberIn(rest);
    const value = c !== null && base !== "e" ? base ** c : null;
    out.unshift(c === 0 ? num(1) : value !== null && Number.isInteger(value) && value < 1e6 ? num(value) : c === 1 ? B : bin("^", B, rest));
  }
  return out.length === 1 ? out[0] : E.tidy(out.reduce((a, b) => bin("*", a, b)));
}
function exponential(rel: Relation, base: number | "e"): Outcome {
  if (base !== "e" && (base <= 0 || base === 1)) throw new NoWay("הבסיס צריך להיות חיובי ושונה מ-1");
  if (rel.sides.some((s) => s.pm)) throw new NoWay("קודם מפרידים לשתי האפשרויות של ±");
  const E = new Engine(rel.sides.map((s) => s.e));
  const sides = rel.sides.map((s) => expOf(s.e, base, E));
  const small = base !== "e" && base < 1;
  // the logarithm said that what is inside it is positive, and now nothing says it
  const inside = rel.sides.flatMap((s) => parts(s.e, (x) => LOGS(x) !== null && namesOf(x).length > 0).map((x) => LOGS(x)!.of));
  const kept = (of: Expr) => { const x = signOf(of); return x?.s === 1 && !x.zero; };
  const odd = rel.sides.flatMap((s) => termsOf(s.e)).every((t) => { const { c, items } = factorsOf(t); return !items.length || Math.abs(c % 2) === 1; });
  const told = rel.rels.every((x) => x === "=") && inside.length === 1 && odd && sides.some((s) => signOf(s)?.s === 1 && !signOf(s)!.zero);
  const conditions = told ? [] : inside.filter((of) => !kept(of)).map(above);
  return {
    mark: r`${base === "e" ? "e" : String(base)}^{(\ \ )}`,
    next: withConditions(writeRelation({ sides: sides.map((e) => ({ e, pm: null })), rels: small ? rel.rels.map((x) => FLIP[x]) : rel.rels }), conditions),
    notes: small ? ["הבסיס קטן מ-1: הסימן התהפך"] : [],
  };
}

// ---------- calculus ----------

const LEIBNIZ = /^\\frac\{d([a-zA-Z])\}\{d([a-zA-Z])\}$/;
const PRIMED = /^([a-zA-Z])('*)(\([a-zA-Z]\))?$/;
/** The derivative of something that is written as one name. null: a letter that isn't a function. */
function primed(name: string): string | null {
  const l = LEIBNIZ.exec(name);
  if (l) return `${l[1]}''`;
  const m = PRIMED.exec(name);
  return m && (m[2] || m[3]) ? `${m[1]}${m[2]}'${m[3] ?? ""}` : null;
}
function unprimed(name: string): string | null {
  const l = LEIBNIZ.exec(name);
  if (l) return l[1];
  const m = PRIMED.exec(name);
  return m && m[2] ? `${m[1]}${m[2].slice(1)}${m[3] ?? ""}` : null;
}
function by(rel: Relation, typed: string | null): string {
  if (typed) return typed;
  const names = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  for (const n of names) {
    const v = LEIBNIZ.exec(n)?.[2] ?? /\(([a-zA-Z])\)$/.exec(n)?.[1];
    if (v) return v;
  }
  const letters = byLikelyUnknown(names.filter(only)).filter((n) => n !== "y" || names.length === 1);
  if (letters.includes("x")) return "x";
  if (letters.includes("t")) return "t";
  return letters[0] ?? "x";
}

function derive(rel: Relation, typed: string | null): Outcome {
  if (rel.rels.some((x) => x !== "=")) throw new NoWay("לא גוזרים אי־שוויון: הנגזרות לא שומרות על הסימן");
  if (rel.sides.some((s) => s.pm)) throw new NoWay("קודם מפרידים לשתי האפשרויות של ±");
  const v = by(rel, typed);
  const all = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  if (all.some((n) => /^d[a-z]$/.test(n))) throw new NoWay("כאן יש dx או dy: עושים אינטגרל ולא נגזרת");
  const has = all.includes(v) || all.some((n) => n.endsWith(`(${v})`));
  // when the variable itself isn't there, such as x² + y² = 25 by t, all the letters move with it
  const moving = (n: string) => n !== v && only(n) && (n === "y" || (!has && /[xyzrhsuvAVSPL]/.test(n)));
  const E = new Engine([...rel.sides.map((s) => s.e), ...all.flatMap((n) => (moving(n) ? [variable(`${n}'`)] : []))]);
  const one = (e: Expr): Expr => {
    const terms = namesOf(e).flatMap((n): Expr[] => {
      const d = n === v ? null : primed(n) ?? (moving(n) ? `${n}'` : undefined);
      if (d === undefined) return [];
      if (d === null && n !== v) return [];
      const own = stand(e, n);
      const back = termsOf(own).filter((t) => namesOf(t).includes(HERE)).map((t) => {
        const f = replacePart(replacePart(derivativeOf(t, HERE), variable(HERE), variable(n)), variable("ξ"), variable(HERE));
        return isSum(f) ? total(termsOf(f).map((x) => E.tidy(x))) : E.tidy(f);
      });
      if (!back.length) return [];
      const f = back.length > 1 ? E.sum(back) : back[0];
      return [d === null ? f : isSum(f) ? bin("*", f, variable(d)) : E.tidy(bin("*", f, variable(d)))];
    });
    return terms.length ? (terms.length === 1 ? terms[0] : E.sum(terms)) : ZERO;
  };
  const sides = rel.sides.map((s): Side => ({ e: one(s.e), pm: null }));
  const isFunction = all.some((n) => primed(n) !== null || moving(n));
  return {
    mark: r`\frac{d}{d${v}}`,
    next: writeRelation({ sides, rels: rel.rels }),
    notes: isFunction ? (all.some((n) => moving(n)) ? [`$${all.filter(moving).join(", ")}$ ${all.filter(moving).length > 1 ? "הן פונקציות" : "היא פונקציה"} של $${v}$, ולכן מופיעה הנגזרת הפנימית`] : []) : ["גוזרים שני אגפים רק כשהשוויון נכון לכל ערך של המשתנה. משוואה שמחפשים לה פתרון לא גוזרים"],
  };
}
/** The letter that is being derived gets a name of its own, so that the others are constants. */
const HERE = "x";
const stand = (e: Expr, n: string): Expr => (n === HERE ? e : replacePart(replacePart(e, variable(HERE), variable("ξ")), variable(n), variable(HERE)));
function integral(rel: Relation, typed: string | null): Outcome {
  if (rel.rels.some((x) => x !== "=") || rel.sides.length !== 2) throw new NoWay("אינטגרל עושים כאן על שני אגפים של שוויון");
  if (rel.sides.some((s) => s.pm)) throw new NoWay("קודם מפרידים לשתי האפשרויות של ±");
  const v = by(rel, typed);
  const E = new Engine([...rel.sides.map((s) => s.e), variable(v)]);
  const names = [...new Set(rel.sides.flatMap((s) => namesOf(s.e)))];
  let mark = r`\int d${v}`;
  let logs = false;
  const term = (t: Expr, x: string): Expr => {
    const { c, items } = factorsOf(t);
    const out = items.filter((i) => !namesOf(i.base).includes(x));
    const inner = items.filter((i) => namesOf(i.base).includes(x));
    const build = (list: typeof items, k: number) => list.reduce<Expr>((s, i) => (i.power < 0 ? bin("/", s, i.power === -1 ? i.base : bin("^", i.base, constant(-i.power))) : bin("*", s, i.power === 1 ? i.base : bin("^", i.base, constant(i.power)))), constant(k));
    // what is a function of x can't stay inside, except for a derivative that stands alone
    const own = out.find((i) => unprimed(i.base.t === "var" ? i.base.name : "") !== null);
    if (own && own.power === 1 && !inner.length && !out.some((i) => i !== own && i.base.t === "var" && !only(i.base.name))) {
      return E.tidy(bin("*", build(out.filter((i) => i !== own), c), variable(unprimed((own.base as { name: string }).name)!)));
    }
    if (out.some((i) => namesOf(i.base).some((n) => !only(n) || (n === "y" && x !== "y")))) throw new NoWay("כאן יש פונקציה שלא יודעים מה האינטגרל שלה. אפשר להפריד משתנים קודם");
    const F = integrate(build(inner, 1), x);
    if (!F) throw new NoWay("לא מצאתי אינטגרל לאחד האגפים");
    if (tex(F.F).includes(r`\ln`)) logs = true;
    return out.length || c !== 1 ? E.scale(F.F, build(out, c), false) : F.F;
  };
  const one = (e: Expr): Expr => {
    if (isNil(e)) return ZERO;
    const d = namesOf(e).find((n) => /^d[a-z]$/.test(n));
    if (d) {
      const f = E.tidy(bin("/", e, variable(d)));
      if (namesOf(f).includes(d)) throw new NoWay(`כל איבר באגף צריך להיות כפול $${d}$`);
      if (namesOf(f).some((n) => n !== d[1] && (n === "x" || n === "y"))) throw new NoWay("קודם מפרידים משתנים: באגף אחד רק y ובאגף השני רק x");
      mark = r`\int`;
      return total(termsOf(f).map((t) => term(t, d[1])));
    }
    if (names.some((n) => /^d[a-z]$/.test(n))) throw new NoWay("באגף אחד חסר dx או dy");
    return total(termsOf(e).map((t) => term(t, v)));
  };
  const [a, b] = rel.sides.map((s) => one(s.e));
  const C = names.includes("C") ? (names.includes("C_1") ? "C_2" : "C_1") : "C";
  return { mark, next: `${tex(a)}=${isNil(b) ? C : `${tex(b)}+${C}`}`, notes: [`הקבוע $${C}$ נכתב פעם אחת, באגף ימין`, ...(logs ? ["אם האינטגרל נותן לוגריתם, בפנים יש ערך מוחלט"] : [])] };
}

// ---------- several equations ----------

function combine(rel: Relation, op: Extract<Operation, { kind: "combine" }>, others: ReadonlyMap<number, string>, typed: string, own?: number): Outcome {
  const known = new Map<string, Relation>([["#", rel]]);
  for (const n of op.ids) {
    try {
      known.set(`#${n}`, readRelation(others.get(n) ?? ""));
    } catch {
      throw new NoWay(`(${n}) היא לא משוואה שאפשר לחבר`);
    }
  }
  const used = namesOf(op.e).filter((n) => n.startsWith("#"));
  const list = used.map((n) => known.get(n)!);
  if (list.some((x) => x.sides.length !== 2 || x.sides.some((s) => s.pm))) throw new NoWay("מחברים משוואות שיש בהן שני אגפים, בלי ±");
  const strict = list.map((x) => x.rels[0]).filter((x) => x !== "=");
  const side = (i: number) => used.reduce((e, n) => replacePart(e, variable(n), known.get(n)!.sides[i].e), op.e);
  // how much of each equation there is, when it's a sum of multiples
  const env = (n: string, k: number) => Object.fromEntries(used.map((u) => [u, u === n ? k : 0]));
  const c = used.map((n) => evaluate(op.e, env(n, 1)) - evaluate(op.e, env(n, 0)));
  const linear = envs(used).every((x) => Math.abs(evaluate(op.e, x) - used.reduce((s, n, i) => s + c[i] * x[n], 0)) < 1e-7);
  let rels: Rel[] = ["="];
  if (strict.length) {
    const directions = used.flatMap((n, i) => { const x = known.get(n)!.rels[0]; return x === "=" ? [] : [c[i] > 0 ? x : FLIP[x]]; });
    if (!linear || directions.some((x) => x === "\\ne ") || new Set(directions.map((x) => /<|le/.test(x))).size > 1) throw new NoWay("אי־שוויונות מחברים רק באותו כיוון, ולא מחסרים");
    rels = [directions.find((x) => x === "<" || x === ">") ?? directions[0]];
  }
  const [a, b] = [side(0), side(1)];
  const E = new Engine([a, b]);
  const text = typed.trim().replace(/[−–]/g, "-").replace(/\s+/g, "").replace(/[*×∙•·]/g, "").replace(/\//g, ":").replace(/([\da-z)])(?=\(\d)/g, r`$1\cdot `).replace(/(\(\d+\))(?=[\da-z])/g, r`$1\cdot `);
  // "-2(2)" goes on from the selected equation
  const goesOn = namesOf(op.e).includes("#");
  const conditions: string[] = [];
  if (!linear) {
    for (const d of parts(op.e, (x) => x.t === "bin" && x.op === "/").map((x) => (x as Extract<Expr, { t: "bin" }>).b)) {
      const below = used.reduce((e, n) => replacePart(e, variable(n), known.get(n)!.sides[0].e), d);
      const right = numberIn(used.reduce((e, n) => replacePart(e, variable(n), known.get(n)!.sides[1].e), d));
      if (!right) conditions.push(...notZero(below));
    }
  }
  return {
    mark: goesOn && !own ? text : "",
    ...(goesOn && !own ? {} : { from: goesOn ? `(${own})${text}` : text }),
    next: withConditions(writeRelation({ sides: [{ e: E.tidy(a), pm: null }, { e: E.tidy(b), pm: null }], rels }), conditions),
    notes: !linear && conditions.length ? ["חילוק משוואות: האגף שבו מחלקים לא יכול להיות אפס"] : [],
  };
}

/** One operation, typed in a line, on the equation. `others`: the numbered equations of the lesson, `own`: the number of this one. */
export function operate(latex: string, typed: string, others: ReadonlyMap<number, string> = new Map(), own?: number): Outcome {
  const rel = readRelation(latex);
  const { op, sign } = readOperation(typed, [...others.keys()]);
  return tidyNumbers(op.kind === "combine" ? combine(rel, op, others, typed, own) : apply(rel, op, sign));
}
/** The same with an operation that is already known. */
export const operateBy = (latex: string, op: Exclude<Operation, { kind: "combine" }>): Outcome => tidyNumbers(apply(readRelation(latex), op, null));
/** An irrational number that came out as a decimal. */
const tidyNumbers = (out: Outcome): Outcome => (isLong(out.next) ? { ...out, next: rounded(out.next), notes: [...out.notes, "המספרים מקורבים"] } : out);
function apply(rel: Relation, op: Exclude<Operation, { kind: "combine" }>, sign: Typed["sign"]): Outcome {
  switch (op.kind) {
    case "add": {
      if (isNil(op.by)) throw new NoWay("הוספת אפס לא משנה כלום");
      const E = new Engine([...rel.sides.flatMap((s) => (s.pm ? [s.e, s.pm] : [s.e])), op.by]);
      const t = tex(op.by);
      return { mark: /^-/.test(t) ? t : `+${t}`, next: writeRelation({ sides: rel.sides.map(({ e, pm }) => ({ e: E.sum([e, op.by]), pm })), rels: rel.rels }), notes: [] };
    }
    case "times": return scaleAll(rel, op.by, false, sign);
    case "over": return scaleAll(rel, op.by, true, sign);
    case "power": return power(rel, op.n);
    case "root": return root(rel, op.n);
    case "ln": return logarithm(rel, op.base);
    case "exp": return exponential(rel, op.base);
    case "derive": return derive(rel, op.v);
    default: return integral(rel, op.v);
  }
}
/** Is it something that this can work on? */
export function canOperate(latex: string): boolean {
  try {
    readRelation(latex);
    return true;
  } catch {
    return false;
  }
}
