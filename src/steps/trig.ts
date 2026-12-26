import { asConstant, build, factorsOf, itemExpr } from "../analysis/factors";
import { constant, degree, fromPoly, hasVariable, scaled, termsOf, toPoly, total, trim, type Poly } from "../analysis/poly";
import { bin, call, evaluate, neg, num, substitute, variable, type Expr } from "../investigate/expr";
import { findRoots } from "../investigate/numeric";
import { angleTex, angleValue, commonPeriod, familyTex, holdsValue, joined, piTex, reduced, stretched, valuesIn, type Angle, type Family } from "./angles";
import { at, close, fraction, isSum, isZero, list, Notes, NoWay, parts, replacePart, tex, whole, type Solved } from "./common";
import { ALL, conditions, isPower, satisfied, solvePoly } from "./equation";

/** The part of the line in which the solutions are asked for. */
export interface Within {
  lo: number;
  hi: number;
  /** false when the end itself isn't in it. */
  low: boolean;
  high: boolean;
  latex: string;
}
type Out = Family[] | typeof ALL;

const FN = /^(sin|cos|tan|cot)$/;
type Wave = Extract<Expr, { t: "call" }>;
export const isTrig = (x: Expr): x is Wave => x.t === "call" && FN.test(x.fn) && hasVariable(x);
const T = variable("t");
const S = (g: Expr) => call("sin", g);
const C = (g: Expr) => call("cos", g);
const same = (a: Expr, b: Expr) => JSON.stringify(a) === JSON.stringify(b);
const union = (all: readonly Out[]): Out => (all.includes(ALL) ? ALL : (all as Family[][]).flat());

/** An argument ax + b·π. b is null when it isn't a multiple of π. */
interface Arg {
  a: number;
  b: number;
}
function argOf(g: Expr, v: string): Arg | null {
  const at0 = evaluate(g, { [v]: 0 });
  const a = evaluate(g, { [v]: 1 }) - at0;
  if (![2.3, -1.7, 5.1].every((x) => close(evaluate(g, { [v]: x }), a * x + at0))) return null;
  if (!fraction(a, 60) || Math.abs(a) < 1e-9) return null;
  const b = at0 / Math.PI;
  return { a: (([n, d]) => n / d)(fraction(a, 60)!), b: fraction(b, 360) ? (([n, d]) => n / d)(fraction(b, 360)!) : NaN };
}
const argExpr = ({ a, b }: Arg, v: string): Expr => {
  const turn = constant(Math.abs(b) * Math.PI);
  if (!a) return b < 0 ? neg(turn) : turn;
  const x = Number.isInteger(1 / a) && Math.abs(a) < 1 ? (a < 0 ? neg(bin("/", variable(v), num(-1 / a))) : bin("/", variable(v), num(1 / a))) : scaled(a, variable(v));
  if (!b) return x;
  return a < 0 && b > 0 ? bin("-", turn, x.t === "neg" ? x.a : x) : bin(b < 0 ? "-" : "+", x, turn);
};

// ---------- sin g = c ----------

/** arcsin c and the like: a nice angle, or the function itself. */
function inverse(fn: "asin" | "acos" | "atan", c: number, shown: Expr): Angle {
  const v = fn === "asin" ? Math.asin(c) : fn === "acos" ? Math.acos(c) : Math.atan(c);
  const f = fraction(v / Math.PI, 60);
  if (f && [1, 2, 3, 4, 5, 6, 8, 10, 12].includes(f[1])) return { pi: f[0] / f[1] };
  if (c < 0 && fn !== "acos") return { pi: 0, part: { k: -1, e: call(fn, shown.t === "neg" ? shown.a : shown.t === "num" ? num(-shown.v) : constant(-c)) } };
  return { pi: 0, part: { k: 1, e: call(fn, shown) } };
}
const minus = (a: Angle, pi = 0): Angle => ({ pi: pi - a.pi + 0, ...(a.part ? { part: { ...a.part, k: -a.part.k } } : {}) });

/** g = the given families, and then x itself. */
function isolate(g: Expr, families: Family[], v: string, notes: Notes, why: string): Family[] {
  const arg = argOf(g, v);
  if (!arg) throw new NoWay("הביטוי שבתוך הפונקציה הטריגונומטרית צריך להיות ישר, כמו 2x+π/3");
  const inside = tex(g);
  const shown = (lead: string, all: Family[]) => list(all.map((f) => `${lead}=${familyTex(f)}`));
  // x = ±π/3 + 2πk
  const pair = families.length === 2 && close(angleValue(families[0].base), -angleValue(families[1].base));
  const both = (lead: string, all: Family[]) => (pair && !arg.b && all.length === 2 ? `${lead}=\\pm ${familyTex(all[0]).replace(/^-/, "")}` : shown(lead, all));
  notes.say(why, both(inside, families));
  if (g.t === "var") return families;
  const { a, b } = arg;
  if (Number.isNaN(b)) throw new NoWay("הזווית שנוספת לנעלם צריכה להיות כפולה של π");
  const moved = families.map((f) => ({ ...f, base: { ...f.base, pi: f.base.pi - b } }));
  if (b && Math.abs(a) !== 1) notes.say("מעבירים אגף", shown(tex(argExpr({ a, b: 0 }, v)), moved));
  const out = moved.map((f): Family => ({ base: { pi: f.base.pi / a, ...(f.base.part ? { part: { ...f.base.part, k: f.base.part.k / a } } : {}) }, period: f.period / Math.abs(a) }));
  notes.say("מבודדים את הנעלם", both(v, out));
  return out;
}

/** fn(g) = c, when the equation itself is already written. */
function basic(fn: string, g: Expr, c0: Expr, v: string, notes: Notes): Out {
  const c = evaluate(c0, {});
  const one = (pi: number, period: number, why: string) => isolate(g, [{ base: { pi }, period }], v, notes, why);
  if (fn === "tan") {
    const a = inverse("atan", c, c0);
    return isolate(g, [{ base: a, period: 1 }], v, notes, a.part ? "אין זווית מוכרת, ולכן כותבים arctan. המחזור של טנגנס הוא $\\pi$" : "הפתרון הכללי לטנגנס. המחזור הוא $\\pi$");
  }
  if (fn === "cot") {
    if (Math.abs(c) < 1e-12) return one(0.5, 1, "קוטנגנס מתאפס כשהקוסינוס מתאפס");
    const t = constant(1 / c);
    notes.say("עוברים לטנגנס: $\\cot\\alpha=\\frac{1}{\\tan\\alpha}$", `${tex(call("tan", g))}=${tex(t)}`);
    return basic("tan", g, t, v, notes);
  }
  if (Math.abs(c) > 1 + 1e-12) {
    notes.say(`${fn === "sin" ? "סינוס" : "קוסינוס"} הוא תמיד בין $-1$ ל-$1$, ולכן אין פתרון`, `${tex(call(fn, g))}=${tex(c0)}\\ \\times`);
    return [];
  }
  if (fn === "sin") {
    if (Math.abs(c) < 1e-12) return one(0, 1, "סינוס מתאפס בכל כפולה של $\\pi$");
    if (close(Math.abs(c), 1)) return one(c > 0 ? 0.5 : -0.5, 2, `סינוס שווה ל-$${c > 0 ? 1 : -1}$ פעם אחת בכל סיבוב`);
    const a = inverse("asin", c, c0);
    return isolate(g, [{ base: a, period: 2 }, { base: minus(a, 1), period: 2 }], v, notes, `הפתרון הכללי לסינוס: $\\alpha+2\\pi k$ או $\\pi-\\alpha+2\\pi k$${a.part ? ". אין זווית מוכרת, ולכן כותבים arcsin" : ""}`);
  }
  if (Math.abs(c) < 1e-12) return one(0.5, 1, "קוסינוס מתאפס ב-$\\frac{\\pi}{2}$ ובכל קפיצה של $\\pi$");
  if (close(Math.abs(c), 1)) return one(c > 0 ? 0 : 1, 2, `קוסינוס שווה ל-$${c > 0 ? 1 : -1}$ פעם אחת בכל סיבוב`);
  const a = inverse("acos", c, c0);
  return isolate(g, [{ base: a, period: 2 }, { base: minus(a), period: 2 }], v, notes, `הפתרון הכללי לקוסינוס: $\\pm\\alpha+2\\pi k$${a.part ? ". אין זווית מוכרת, ולכן כותבים arccos" : ""}`);
}

// ---------- polynomials in s = sin u and c = cos u ----------

type Pair = Map<string, number>;
const one = (c: number, i = 0, j = 0): Pair => new Map(c ? [[`${i},${j}`, c]] : []);
const entries = (p: Pair) => [...p].map(([k, c]) => { const [i, j] = k.split(",").map(Number); return { i, j, c }; });
function put(p: Pair, i: number, j: number, c: number) {
  const next = (p.get(`${i},${j}`) ?? 0) + c;
  if (Math.abs(next) < 1e-10) p.delete(`${i},${j}`);
  else p.set(`${i},${j}`, next);
}
function plus(p: Pair, q: Pair, k = 1): Pair {
  const out = new Map(p);
  for (const { i, j, c } of entries(q)) put(out, i, j, k * c);
  return out;
}
function times(p: Pair, q: Pair): Pair {
  const out: Pair = new Map();
  for (const a of entries(p)) for (const b of entries(q)) put(out, a.i + b.i, a.j + b.j, a.c * b.c);
  return out;
}
const power = (p: Pair, n: number) => Array.from({ length: n }).reduce<Pair>((s) => times(s, p), one(1));
const monomial = (p: Pair) => (p.size === 1 ? entries(p)[0] : null);
const highest = (p: Pair, at: "i" | "j") => Math.max(0, ...entries(p).map((x) => x[at]));

/** e as a fraction of two polynomials in sin g and cos g. null when something else is in it. */
function toPair(e: Expr, g: Expr): [Pair, Pair] | null {
  if (!hasVariable(e)) return [one(evaluate(e, {})), one(1)];
  if (isTrig(e)) {
    if (!same(e.args[0], g)) return null;
    return e.fn === "sin" ? [one(1, 1), one(1)] : e.fn === "cos" ? [one(1, 0, 1), one(1)] : e.fn === "tan" ? [one(1, 1), one(1, 0, 1)] : [one(1, 0, 1), one(1, 1)];
  }
  if (e.t === "neg") {
    const a = toPair(e.a, g);
    return a && [times(one(-1), a[0]), a[1]];
  }
  if (e.t !== "bin") return null;
  const a = toPair(e.a, g);
  if (!a) return null;
  if (e.op === "^") {
    const n = hasVariable(e.b) ? NaN : evaluate(e.b, {});
    if (!Number.isInteger(n) || Math.abs(n) > 6) return null;
    return n >= 0 ? [power(a[0], n), power(a[1], n)] : [power(a[1], -n), power(a[0], -n)];
  }
  const b = toPair(e.b, g);
  if (!b) return null;
  if (e.op === "*") return [times(a[0], b[0]), times(a[1], b[1])];
  if (e.op === "/") return b[0].size ? [times(a[0], b[1]), times(a[1], b[0])] : null;
  const k = e.op === "+" ? 1 : -1;
  return JSON.stringify([...a[1]]) === JSON.stringify([...b[1]]) ? [plus(a[0], b[0], k), a[1]] : [plus(times(a[0], b[1]), times(b[0], a[1]), k), times(a[1], b[1])];
}
/** sin²x cos x, the highest powers first. */
function pairExpr(p: Pair, g: Expr): Expr {
  const all = entries(p).sort((a, b) => b.i + b.j - a.i - a.j || b.i - a.i);
  if (!all.length) return num(0);
  return total(all.map(({ i, j, c }) => {
    const factors = [i ? (i === 1 ? S(g) : bin("^", S(g), num(i))) : null, j ? (j === 1 ? C(g) : bin("^", C(g), num(j))) : null].filter(Boolean) as Expr[];
    return factors.length ? scaled(c, factors.reduce((a, b) => bin("*", a, b))) : constant(c);
  }));
}
/** Whole coefficients without a common factor, and a positive first one. */
function tidied(p: Pair, g: Expr): Pair {
  const all = entries(p);
  const [first] = termsOf(pairExpr(p, g));
  const lead = first?.t === "neg" || (first?.t === "num" && first.v < 0) ? -1 : 1;
  const values = whole([...all.map((x) => x.c), 1e-300].slice(0, -1).length ? all.map((x) => x.c) : [1]);
  const k = (values[0] / all[0].c) * (Math.sign(values[0] / all[0].c) * lead);
  return new Map(all.map(({ i, j, c }) => [`${i},${j}`, Number.isInteger(Math.round(c * k * 1e9) / 1e9) ? Math.round(c * k) : c * k]));
}
const zero = (e: Expr) => `${tex(e)}=0`;

/** P(sin g, cos g) = 0. The equation is already written. */
function solvePair(P0: Pair, g: Expr, v: string, notes: Notes): Out | null {
  const P = tidied(P0, g);
  const all = entries(P);
  const [s, c] = [S(g), C(g)];
  if (!all.length) return ALL;
  if (all.length === 1 && !all[0].i && !all[0].j) return [];
  const show = (p: Pair) => zero(pairExpr(p, g));

  // a common factor
  const [mi, mj] = [Math.min(...all.map((x) => x.i)), Math.min(...all.map((x) => x.j))];
  if (mi + mj > 0) {
    const rest = tidied(new Map(all.map((x) => [`${x.i - mi},${x.j - mj}`, x.c])), g);
    const outside = [mi ? s : null, mj ? c : null].filter(Boolean) as Expr[];
    const alone = rest.size === 1;
    if (!alone) {
      const front = pairExpr(one(1, mi, mj), g);
      notes.say("מוציאים גורם משותף", `${tex(front)}\\left(${tex(pairExpr(rest, g))}\\right)=0`);
    }
    const factors = [...outside, ...(alone ? [] : [pairExpr(rest, g)])];
    if (factors.length > 1) notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", list(factors.map(zero)));
    const found: Out[] = outside.map((f) => {
      notes.say("פותרים כל גורם בנפרד", zero(f));
      return basic((f as Wave).fn, g, num(0), v, notes);
    });
    if (!alone) {
      notes.say(outside.length > 1 ? "הגורם האחרון" : "הגורם השני", show(rest));
      const more = solvePair(rest, g, v, notes);
      if (!more) return null;
      found.push(more);
    }
    return union(found);
  }

  const [ds, dc] = [highest(P, "i"), highest(P, "j")];
  if (!ds || !dc) return single(P, ds ? "sin" : "cos", g, v, notes);
  const only = (at: "i" | "j") => all.every((x) => x[at] % 2 === 0);
  // a sin + b cos = 0 and its like of the second degree: divide by the cosine
  const degrees = new Set(all.map((x) => x.i + x.j));
  const second = degrees.size <= 2 && [...degrees].every((d) => d === 2 || d === 0) && (P.has("1,1"));
  if (degrees.size === 1 && degrees.has(1)) {
    const [a, b] = [P.get("1,0")!, P.get("0,1")!];
    const k = constant(-b / a);
    notes.say(`מחלקים ב-$${tex(c)}$. מותר, כי אם $${tex(c)}=0$ אז גם $${tex(s)}=0$, וזה לא ייתכן`, `${tex(scaled(a, call("tan", g)))}${b < 0 ? "-" : "+"}${tex(constant(Math.abs(b)))}=0`);
    notes.say("מבודדים את הטנגנס", `${tex(call("tan", g))}=${tex(k)}`);
    return basic("tan", g, k, v, notes);
  }
  if (second) {
    const d = P.get("0,0") ?? 0;
    const [a, b, e] = [(P.get("2,0") ?? 0) + d, P.get("1,1")!, (P.get("0,2") ?? 0) + d];
    if (d && !P.get("2,0") && !P.get("0,2")) {
      // sin x cos x = c is half of sin 2x
      const arg = argOf(g, v);
      if (arg && !Number.isNaN(arg.b)) {
        const twice = argExpr({ a: 2 * arg.a, b: 2 * arg.b }, v);
        const value = constant((-2 * d) / b);
        notes.say("זהות: $\\sin\\alpha\\cos\\alpha=\\frac{1}{2}\\sin 2\\alpha$", `${tex(S(twice))}=${tex(value)}`);
        return basic("sin", twice, value, v, notes);
      }
    }
    const H = new Map(([["2,0", a], ["1,1", b], ["0,2", e]] as const).filter(([, x]) => Math.abs(x) > 1e-10));
    if (d) notes.say(`כותבים $1=${tex(pairExpr(plus(one(1, 2), one(1, 0, 2)), g))}$, כדי שכל האיברים יהיו ממעלה שנייה`, show(H));
    if (!H.has("2,0") || !H.has("0,2")) return solvePair(H, g, v, notes);
    const p = whole([e, b, a]);
    const tan = call("tan", g);
    notes.say(`מחלקים ב-$${tex(bin("^", c, num(2)))}$. מותר, כי אם $${tex(c)}=0$ אז גם $${tex(s)}=0$, וזה לא ייתכן`, zero(substitute(fromPoly(p, "t"), "t", tan)));
    return byLetter(p, "tan", g, v, notes);
  }
  // one of them only in even powers: sin² + cos² = 1
  for (const [at, from, to] of [["j", c, s], ["i", s, c]] as const) {
    if (!only(at)) continue;
    let out: Pair = new Map();
    for (const x of all) out = plus(out, times(at === "j" ? one(x.c, x.i) : one(x.c, 0, x.j), power(plus(one(1), at === "j" ? one(1, 2) : one(1, 0, 2), -1), x[at] / 2)));
    if (!out.size) return ALL;
    out = tidied(out, g);
    notes.say(`זהות: $${tex(bin("^", from, num(2)))}=1-${tex(bin("^", to, num(2)))}$`, show(out));
    return solvePair(out, g, v, notes);
  }
  // sin x + cos x, or their difference, as a factor
  const constants = P.get("0,0") ?? 0;
  for (const Q of constants ? [P, plus(plus(P, one(constants), -1), plus(one(constants, 2), one(constants, 0, 2)))] : [P]) {
    for (const k of [1, -1]) {
      const q = divided(Q, k);
      if (!q) continue;
      const factor = plus(one(1, 1), one(k, 0, 1));
      const rest = tidied(q, g);
      if (Q !== P) notes.say("כותבים $1=\\sin^2\\alpha+\\cos^2\\alpha$", show(Q));
      const [A, B] = [pairExpr(factor, g), pairExpr(rest, g)];
      notes.say("מפרקים לגורמים", `\\left(${tex(A)}\\right)${isSum(B) ? `\\left(${tex(B)}\\right)` : `\\cdot ${tex(B)}`}=0`);
      notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", list([A, B].map(zero)));
      return union([factor, rest].map((f, i) => {
        notes.say(i ? "הגורם השני" : "הגורם הראשון", show(f));
        const found = solvePair(f, g, v, notes);
        if (!found) throw new NoWay(MESSAGE);
        return found;
      }));
    }
  }
  // (2 sin x − 1)(cos x + 1)
  if (ds === 1 && dc === 1 && P.has("1,1")) {
    const [a, b, e, d] = ["1,1", "1,0", "0,1", "0,0"].map((k) => P.get(k) ?? 0);
    if (Math.abs(a * d - b * e) < 1e-9) {
      const [f1, f2] = [whole([e, a]), whole([b, a])].map((p, i) => new Map(([["0,0", p[0]], [i ? "0,1" : "1,0", p[1]]] as [string, number][]).filter(([, x]) => x)));
      notes.say("מוציאים גורם משותף מכל זוג איברים, ומפרקים", `\\left(${tex(pairExpr(f1, g))}\\right)\\left(${tex(pairExpr(f2, g))}\\right)=0`);
      notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", list([f1, f2].map(show)));
      return union([f1, f2].map((f, i) => {
        notes.say(i ? "הגורם השני" : "הגורם הראשון", show(f));
        return single(f, i ? "cos" : "sin", g, v, notes);
      }));
    }
  }
  // a sin x + b cos x = c
  if (ds === 1 && dc === 1 && !P.has("1,1")) {
    const [a, b, d] = [P.get("1,0")!, P.get("0,1")!, P.get("0,0")!];
    const R = Math.hypot(a, b);
    const arg = argOf(g, v);
    if (!arg || Number.isNaN(arg.b)) return null;
    const [sign, A, B] = a < 0 ? [-1, -a, -b] : [1, a, b];
    const phi = inverse("atan", Math.abs(B) / A, constant(Math.abs(B) / A));
    const op = B < 0 ? "-" : "+";
    const value = constant((-d * sign) / R);
    const root = tex(constant(R));
    notes.say(`זווית עזר: $${tex(pairExpr(new Map([["1,0", A], ["0,1", B]]), g))}=R\\sin\\left(${tex(g)}${op}\\varphi\\right)$, כאשר $R=\\sqrt{a^2+b^2}$ ו-$\\tan\\varphi=\\left|\\frac{b}{a}\\right|$`, `R=${root},\\quad \\varphi=${angleTex(phi)}`);
    const inside = `${tex(g)}${op}${angleTex(phi)}`;
    notes.say("המשוואה בעזרת זווית העזר", `\\sin\\left(${inside}\\right)=${tex(value)}`);
    const shift: Angle = B < 0 ? minus(phi) : phi;
    if (!phi.part) return basic("sin", argExpr({ a: arg.a, b: arg.b + shift.pi }, v), value, v, notes);
    // φ isn't a known angle, so that it's carried as it is
    const y = evaluate(value, {});
    if (Math.abs(y) > 1 + 1e-12) return basic("sin", g, value, v, notes);
    const base = inverse("asin", y, value);
    const both: Family[] = close(Math.abs(y), 1) ? [{ base, period: 2 }] : [{ base, period: 2 }, { base: minus(base, 1), period: 2 }];
    const angle = phi.part.e;
    const side = B < 0 ? -1 : 1;
    // arcsin c − φ and π − (arcsin c + φ) are carried as one part
    const shifted = both.map((f): Family => {
      const own = f.base.part;
      return { ...f, base: { pi: f.base.pi, part: own ? { k: own.k, e: bin(side * own.k > 0 ? "-" : "+", own.e, angle) } : { k: -side, e: angle } } };
    });
    return isolate(g, shifted, v, notes, "הפתרון הכללי לסינוס, ומעבירים את $\\varphi$ אגף");
  }
  return null;
}
/** P/(s + k·c), when it divides. */
function divided(P: Pair, k: number): Pair | null {
  // s = w − k·c: every term must have a w
  const inW = entries(P).reduce<Pair>((sum, { i, j, c }) => plus(sum, times(power(plus(one(1, 1), one(-k, 0, 1)), i), one(c, 0, j))), new Map());
  if (entries(inW).some((x) => !x.i)) return null;
  const less = new Map(entries(inW).map((x) => [`${x.i - 1},${x.j}`, x.c]));
  const out = entries(less).reduce<Pair>((sum, { i, j, c }) => plus(sum, times(power(plus(one(1, 1), one(k, 0, 1)), i), one(c, 0, j))), new Map());
  const flat = out.size === 1 && monomial(out)!.i + monomial(out)!.j === 0;
  return out.size && !flat ? out : null;
}

/** Only the sine, or only the cosine. */
function single(P: Pair, fn: "sin" | "cos", g: Expr, v: string, notes: Notes): Out {
  const n = highest(P, fn === "sin" ? "i" : "j");
  const p: Poly = trim(Array.from({ length: n + 1 }, (_, k) => P.get(fn === "sin" ? `${k},0` : `0,${k}`) ?? 0));
  return byLetter(p, fn, g, v, notes);
}
/** p(fn g) = 0, through t when it isn't of the first degree. */
function byLetter(p: Poly, fn: string, g: Expr, v: string, notes: Notes): Out {
  const wave = call(fn, g);
  if (degree(p) === 1) {
    const c = constant(-p[0] / p[1]);
    notes.say(`מבודדים את ה${NAMES[fn]}`, `${tex(wave)}=${tex(c)}`);
    return basic(fn, g, c, v, notes);
  }
  const pure = p.slice(1, -1).every((x) => !x) && degree(p) === 2;
  if (pure) {
    const y = -p[0] / p[2];
    notes.say(`מבודדים את הריבוע`, `${tex(bin("^", wave, num(2)))}=${tex(constant(y))}`);
    if (y < 0) {
      notes.say("ריבוע לא יכול להיות שלילי, ולכן אין פתרון", `${tex(bin("^", wave, num(2)))}\\ge 0`);
      return [];
    }
    const r = constant(Math.sqrt(y));
    notes.say("מוציאים שורש. יש שתי אפשרויות", `${tex(wave)}=\\pm ${tex(r)}`);
    return union([r, neg(r)].map((c, i) => {
      notes.say(i ? "האפשרות השנייה" : "האפשרות הראשונה", `${tex(wave)}=${tex(c)}`);
      return basic(fn, g, c, v, notes);
    }));
  }
  const t = v === "t" ? "u" : "t";
  notes.say(`מציבים $${t}=${tex(wave)}$`, `${tex(fromPoly(whole(p), t))}=0`);
  const ts = solvePoly(whole(p), t, notes);
  if (ts === ALL) return ALL;
  return union(ts.map((r) => {
    notes.say(`חוזרים מ-$${t}$ ל-$${v}$`, `${tex(wave)}${r.approx ? "\\approx " : "="}${tex(r.expr)}`);
    return basic(fn, g, r.expr, v, notes);
  }));
}
const NAMES: Record<string, string> = { sin: "סינוס", cos: "קוסינוס", tan: "טנגנס", cot: "קוטנגנס" };
const MESSAGE = "המשוואה הטריגונומטרית הזאת לא נפתרת כאן בצעדים. אפשר לראות את הפתרונות בגרף, בכפתור \"הצג בגרף\"";

// ---------- the whole equation ----------

/** ±sin f, with its size. null for anything that isn't a number times one function. */
function waveOf(t: Expr): { c: number; w: Wave } | null {
  const f = factorsOf(t);
  return f.items.length === 1 && f.items[0].power === 1 && isTrig(f.items[0].base) ? { c: f.c, w: f.items[0].base } : null;
}

/** D = 0, already written. */
function solveZero(D: Expr, v: string, notes: Notes): Out {
  if (!hasVariable(D)) return close(evaluate(D, {}), 0) ? ALL : [];
  const plain = toPoly(D, v);
  if (plain) {
    const found = solvePoly(whole(plain), v, notes);
    return found === ALL ? ALL : found.map((r): Family => {
      const f = fraction(r.value / Math.PI, 60);
      return { base: f && r.value ? { pi: f[0] / f[1] } : r.value ? { pi: 0, part: { k: 1, e: r.expr } } : { pi: 0 }, period: 0 };
    });
  }
  // a product
  const f = factorsOf(D);
  // e^x is never zero
  const powers = f.items.filter((i) => isPower(i.base));
  const items = f.items.filter((i) => i.power > 0 && hasVariable(i.base) && !isPower(i.base));
  if (powers.length && items.length) notes.say(`$${tex(itemExpr(powers[0]))}$ תמיד חיובי ולא מתאפס, ולכן הגורם השני שווה לאפס`, items.map((i) => zero(i.base)).join("\\ \\lor\\ "));
  if (f.items.length > 1 || (f.items.length === 1 && f.items[0].power !== 1 && isSum(f.items[0].base))) {
    const tan = items.filter((i) => !(isTrig(i.base) && f.items.some((j) => j.power < 0 && same(j.base, i.base))));
    if (tan.length > 1) notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", list(tan.map((i) => zero(i.base))));
    else if (f.items.some((i) => i.power < 0)) notes.say("שבר שווה לאפס כשהמונה שווה לאפס", tan.map((i) => zero(i.base)).join(""));
    return union(tan.map((i) => {
      if (tan.length > 1) notes.say("פותרים כל גורם בנפרד", zero(i.base));
      return isTrig(i.base) ? basic(i.base.fn, i.base.args[0], num(0), v, notes) : solveZero(i.base, v, notes);
    }));
  }
  const shared = commonOf(D);
  if (shared) {
    notes.say("מוציאים גורם משותף", zero(shared));
    return solveZero(shared, v, notes);
  }
  const terms = termsOf(D).filter((t) => !isZero(t));
  const waves = parts(D, isTrig) as Wave[];
  const args = waves.map((w) => w.args[0]).filter((g, i, all) => all.findIndex((h) => same(g, h)) === i);
  const read = args.map((g) => argOf(g, v));
  if (read.some((x) => !x)) throw new NoWay("הביטוי שבתוך הפונקציה הטריגונומטרית צריך להיות ישר, כמו 2x+π/3");

  const alone = terms.map(waveOf);
  if (terms.length === 2 && alone.every(Boolean) && args.length === 2) {
    const [a, b] = alone as { c: number; w: Wave }[];
    if (close(Math.abs(a.c), Math.abs(b.c))) {
      const found = equalWaves(a.w, b.w, a.c * b.c < 0, v, notes);
      if (found) return found;
    }
  }
  if (args.length > 1) {
    const found = notes.attempt(() => sumToProduct(terms, v, notes)) ?? notes.attempt(() => multiples(D, args, read as Arg[], v, notes));
    if (found) return found;
    throw new NoWay(MESSAGE);
  }
  const g = args[0];
  // only the tangent (with cot and 1/cos²)
  const out = notes.attempt(() => byTangent(D, g, v, notes)) ?? notes.attempt(() => {
    const pair = toPair(D, g);
    if (!pair) return null;
    const [top, bottom] = pair;
    if (!top.size) return ALL;
    const tangled = waves.some((w) => w.fn === "tan" || w.fn === "cot");
    if (tangled) notes.say("כותבים את הטנגנס בעזרת סינוס וקוסינוס", zero(swapTangents(D, g)));
    if (monomial(bottom)?.i !== 0 || monomial(bottom)?.j !== 0) notes.say(`כופלים במכנה $${tex(pairExpr(tidied(bottom, g), g))}$`, zero(pairExpr(tidied(top, g), g)));
    else if (tex(pairExpr(tidied(top, g), g)) !== tex(D)) notes.say(/\\left\(/.test(tex(D)) ? "פותחים סוגריים ומסדרים" : "מסדרים", zero(pairExpr(tidied(top, g), g)));
    return solvePair(top, g, v, notes);
  });
  if (out) return out;
  throw new NoWay(MESSAGE);
}
/** x cos x − cos x is cos x(x − 1). Only where x or a power of e stands beside the functions. */
function commonOf(D: Expr): Expr | null {
  const all = termsOf(D).map((t) => factorsOf(t));
  if (all.length < 2 || !all.some((t) => t.items.some((i) => !parts(i.base, isTrig).length))) return null;
  const common = all[0].items.flatMap((i) => {
    const least = Math.min(...all.map((t) => t.items.find((j) => same(j.base, i.base))?.power ?? 0));
    return least >= 1 ? [{ base: i.base, power: Math.floor(least) }] : [];
  });
  if (!common.length) return null;
  const rest = total(all.map((t) => build(t.c, t.items.map((i) => ({ ...i, power: i.power - (common.find((c) => same(c.base, i.base))?.power ?? 0) })).filter((i) => i.power))));
  return bin("*", build(1, common), rest);
}
const swapTangents = (D: Expr, g: Expr) => replacePart(replacePart(D, call("tan", g), bin("/", S(g), C(g))), call("cot", g), bin("/", C(g), S(g)));

function byTangent(D: Expr, g: Expr, v: string, notes: Notes): Out | null {
  const tan = call("tan", g);
  const hasTan = parts(D, (x) => isTrig(x) && (x.fn === "tan" || x.fn === "cot")).length > 0;
  if (!hasTan) return null;
  const square = bin("^", C(g), num(2));
  let E = replacePart(D, call("cot", g), bin("/", num(1), T));
  E = replacePart(E, square, bin("/", num(1), bin("+", num(1), bin("^", T, num(2)))));
  E = replacePart(E, tan, T);
  if (parts(E, isTrig).length) return null;
  const alone = isolateIn(E);
  if (alone) {
    const fn = parts(D, isTrig).length === 1 ? (parts(D, isTrig)[0] as Wave).fn : "tan";
    if (fn === "tan") {
      notes.say("מבודדים את הטנגנס", `${tex(tan)}=${tex(alone)}`);
      return basic("tan", g, alone, v, notes);
    }
    const c = constant(1 / evaluate(alone, {}));
    if (!Number.isFinite(evaluate(c, {}))) return basic("cot", g, num(0), v, notes);
    notes.say("מבודדים את הקוטנגנס", `${tex(call("cot", g))}=${tex(c)}`);
    return basic("cot", g, c, v, notes);
  }
  if (parts(D, (x) => same(x, square)).length) notes.say("זהות: $\\frac{1}{\\cos^2\\alpha}=1+\\tan^2\\alpha$", zero(replacePart(D, bin("/", num(1), square), bin("+", num(1), bin("^", tan, num(2))))));
  if (parts(D, (x) => isTrig(x) && x.fn === "cot").length) notes.say("$\\cot\\alpha=\\frac{1}{\\tan\\alpha}$", zero(replacePart(D, call("cot", g), bin("/", num(1), tan))));
  const top = numerator(E);
  if (!top) return null;
  return byLetter(whole(top), "tan", g, v, notes);
  function isolateIn(e: Expr): Expr | null {
    const p = numerator(e);
    return p && degree(p) === 1 ? constant(-p[0] / p[1]) : p && degree(p) === 0 && !p[0] ? null : null;
  }
}
/** The numerator of a rational expression in t. */
function numerator(e: Expr): Poly | null {
  const p = toPoly(e, "t");
  if (p) return p;
  // multiplied by t(1 + t²) as far as it's needed
  for (const by of [T, bin("+", num(1), bin("^", T, num(2))), bin("^", T, num(2))]) {
    const q = toPolyLoose(bin("*", e, by));
    if (q) return q;
  }
  return null;
}
function toPolyLoose(e: Expr): Poly | null {
  // values on a grid give the coefficients, when the result really is a polynomial of a low degree
  const xs = [0.5, 1.5, -0.7, 2.1, -1.9];
  const ys = xs.map((x) => evaluate(e, { t: x }));
  if (!ys.every(Number.isFinite)) return null;
  const n = xs.length;
  const m = xs.map((x, i) => [...Array.from({ length: n }, (_, k) => x ** k), ys[i]]);
  for (let i = 0; i < n; i++) {
    const p = m.slice(i).reduce((best, row, k) => (Math.abs(row[i]) > Math.abs(m[best][i]) ? k + i : best), i);
    [m[i], m[p]] = [m[p], m[i]];
    for (let k = 0; k < n; k++) if (k !== i) { const q = m[k][i] / m[i][i]; for (let j = i; j <= n; j++) m[k][j] -= q * m[i][j]; }
  }
  const p = trim(m.map((row, i) => { const c = row[n] / row[i]; return Math.abs(c) < 1e-9 ? 0 : Math.round(c * 1e9) / 1e9; }));
  return [3.3, -2.7, 0.9].every((x) => close(p.reduceRight((s, c) => s * x + c, 0), evaluate(e, { t: x }))) ? p : null;
}

/** sin f = sin g, sin f = −cos g and so on: one function on both sides. */
function equalWaves(a: Wave, b: Wave, equal: boolean, v: string, notes: Notes): Out | null {
  if (/cot/.test(a.fn + b.fn) || (a.fn === "tan") !== (b.fn === "tan")) return null;
  let [f, g] = [a.args[0], b.args[0]];
  let [x, y] = [argOf(f, v)!, argOf(g, v)!];
  let fn = a.fn;
  if (Number.isNaN(x.b) || Number.isNaN(y.b)) return null;
  // the side with the bigger multiple of x stays on the left
  if (Math.abs(y.a) > Math.abs(x.a)) [f, g, x, y, fn] = [g, f, y, x, b.fn];
  const other = fn === a.fn && f === a.args[0] ? b.fn : a.fn;
  const minusSign = equal ? "" : "-";
  const apart = `${tex(call(fn, f))}=${minusSign}${tex(call(other, g))}`;
  if (!notes.steps[notes.steps.length - 1]?.latex?.startsWith(apart)) notes.say("משאירים פונקציה אחת בכל אגף", apart);
  if (fn !== other) {
    // cos β = sin(π/2 − β)
    y = { a: -y.a, b: 0.5 - y.b };
    g = argExpr(y, v);
    notes.say(fn === "sin" ? "עוברים לסינוס: $\\cos\\alpha=\\sin\\left(\\frac{\\pi}{2}-\\alpha\\right)$" : "עוברים לקוסינוס: $\\sin\\alpha=\\cos\\left(\\frac{\\pi}{2}-\\alpha\\right)$", `${tex(call(fn, f))}=${minusSign}${tex(call(fn, g))}`);
  }
  if (!equal) {
    y = fn === "cos" ? { a: -y.a, b: 1 - y.b } : { a: -y.a, b: -y.b + 0 };
    g = argExpr(y, v);
    notes.say(fn === "cos" ? "$-\\cos\\alpha=\\cos(\\pi-\\alpha)$" : fn === "sin" ? "$-\\sin\\alpha=\\sin(-\\alpha)$" : "$-\\tan\\alpha=\\tan(-\\alpha)$", `${tex(call(fn, f))}=${tex(call(fn, g))}`);
  }
  // f = g + 2πk, and f = π − g + 2πk (or −g + 2πk)
  const cases: Arg[] = fn === "tan" ? [y] : [y, fn === "sin" ? { a: -y.a, b: 1 - y.b } : { a: -y.a, b: -y.b + 0 }];
  const period = fn === "tan" ? 1 : 2;
  const line = (z: Arg) => `${tex(f)}=${tex(argExpr(z, v))}+${piTex(period, "k")}`;
  notes.say(fn === "tan" ? "הטנגנסים שווים כשההפרש בין הזוויות הוא כפולה של $\\pi$" : fn === "sin" ? "הסינוסים שווים כשהזוויות שוות, או כשהן משלימות ל-$\\pi$" : "הקוסינוסים שווים כשהזוויות שוות או נגדיות", list(cases.map(line)));
  const out: Family[] = [];
  for (const [i, z] of cases.entries()) {
    const d = x.a - z.a;
    const b0 = z.b - x.b;
    if (cases.length > 1) notes.aside(i ? "האפשרות השנייה" : "האפשרות הראשונה", line(z));
    if (Math.abs(d) < 1e-9) {
      // no x is left: always true, or never
      if (Math.abs(b0 / period - Math.round(b0 / period)) < 1e-9) return ALL;
      notes.tell("הנעלם מצטמצם ונשאר שוויון שלא מתקיים, ולכן אין כאן פתרונות.");
      continue;
    }
    const family = { base: { pi: b0 / d }, period: period / Math.abs(d) };
    if (d !== 1) notes.say("מעבירים אגפים", `${tex(argExpr({ a: d, b: 0 }, v))}=${b0 ? `${piTex(b0)}+` : ""}${piTex(period, "k")}`);
    notes.say("מבודדים את הנעלם", `${v}=${familyTex(family)}`);
    out.push(family);
  }
  return out;
}

/** sin x + sin 3x + sin 2x = 0: the sum of the outer ones is a product. */
function sumToProduct(terms: Expr[], v: string, notes: Notes): Out | null {
  const read = terms.map(waveOf);
  if (terms.length !== 3 || !read.every(Boolean)) return null;
  const all = read as { c: number; w: Wave }[];
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 1], [1, 2, 0]]) {
    let [p, q] = [all[i], all[j]];
    const third = all[k];
    if (p.w.fn !== q.w.fn || !/sin|cos/.test(p.w.fn) || !close(Math.abs(p.c), Math.abs(q.c))) continue;
    let [f, g] = [argOf(p.w.args[0], v)!, argOf(q.w.args[0], v)!];
    if (f.a < g.a) [p, q, f, g] = [q, p, g, f];
    const [mid, half] = [{ a: (f.a + g.a) / 2, b: (f.b + g.b) / 2 }, { a: (f.a - g.a) / 2, b: (f.b - g.b) / 2 }].map((x) => argExpr(x, v));
    const added = p.c * q.c > 0;
    const sin = p.w.fn === "sin";
    const [F, G] = added ? (sin ? [S(mid), C(half)] : [C(mid), C(half)]) : sin ? [C(mid), S(half)] : [S(mid), S(half)];
    const c = (added || sin ? 2 : -2) * p.c;
    const shared = [F, G].find((x) => same(x, third.w));
    if (!shared) continue;
    const other = shared === F ? G : F;
    const identity = `${p.w.fn === "sin" ? "\\sin" : "\\cos"}\\alpha${added ? "+" : "-"}${p.w.fn === "sin" ? "\\sin" : "\\cos"}\\beta`;
    const right = added ? (sin ? "2\\sin\\frac{\\alpha+\\beta}{2}\\cos\\frac{\\alpha-\\beta}{2}" : "2\\cos\\frac{\\alpha+\\beta}{2}\\cos\\frac{\\alpha-\\beta}{2}") : sin ? "2\\cos\\frac{\\alpha+\\beta}{2}\\sin\\frac{\\alpha-\\beta}{2}" : "-2\\sin\\frac{\\alpha+\\beta}{2}\\sin\\frac{\\alpha-\\beta}{2}";
    notes.say(`סכום למכפלה: $${identity}=${right}$`, zero(total([scaled(c, bin("*", F, G)), scaled(third.c, third.w)])));
    const [m, n] = whole([third.c, c]);
    const rest = total([scaled(n, other), constant(m)]);
    notes.say("מוציאים גורם משותף", `${tex(shared)}\\left(${tex(rest)}\\right)=0`);
    notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", list([shared, rest].map(zero)));
    notes.say("הגורם הראשון", zero(shared));
    const first = basic((shared as Wave).fn, (shared as Wave).args[0], num(0), v, notes);
    notes.say("הגורם השני", zero(rest));
    const value = constant(-m / n);
    notes.say(`מבודדים את ה${NAMES[(other as Wave).fn]}`, `${tex(other)}=${tex(value)}`);
    return union([first, basic((other as Wave).fn, (other as Wave).args[0], value, v, notes)]);
  }
  return null;
}

/** sin 2x and cos 2x next to sin x: everything in terms of the smallest angle. */
function multiples(D: Expr, args: Expr[], read: Arg[], v: string, notes: Notes): Out | null {
  const small = read.reduce((m, x, i) => (Math.abs(x.a) < Math.abs(read[m].a) ? i : m), 0);
  const [g, base] = [args[small], read[small]];
  const ratio = read.map((x) => x.a / base.a);
  if (read.some((x, i) => ![1, 2, 3, -1].includes(Math.round(ratio[i] * 1e6) / 1e6) || Math.abs(x.b - ratio[i] * base.b) > 1e-9)) return null;
  const [s, c] = [S(g), C(g)];
  let E = D;
  const used: string[] = [];
  const swap = (from: Expr, to: Expr, identity: string) => {
    if (!parts(E, (x) => same(x, from)).length) return;
    E = replacePart(E, from, to);
    used.push(`$${identity}$`);
  };
  args.forEach((h, i) => {
    const k = Math.round(ratio[i]);
    if (k === -1) {
      swap(S(h), neg(s), "\\sin(-\\alpha)=-\\sin\\alpha");
      swap(C(h), c, "\\cos(-\\alpha)=\\cos\\alpha");
      swap(call("tan", h), neg(call("tan", g)), "\\tan(-\\alpha)=-\\tan\\alpha");
    }
    if (k === 2) {
      swap(S(h), bin("*", num(2), bin("*", s, c)), "\\sin 2\\alpha=2\\sin\\alpha\\cos\\alpha");
      swap(call("tan", h), bin("/", bin("*", num(2), call("tan", g)), bin("-", num(1), bin("^", call("tan", g), num(2)))), "\\tan 2\\alpha=\\frac{2\\tan\\alpha}{1-\\tan^2\\alpha}");
    }
    if (k === 3) {
      swap(S(h), bin("-", bin("*", num(3), s), bin("*", num(4), bin("^", s, num(3)))), "\\sin 3\\alpha=3\\sin\\alpha-4\\sin^3\\alpha");
      swap(C(h), bin("-", bin("*", num(4), bin("^", c, num(3))), bin("*", num(3), c)), "\\cos 3\\alpha=4\\cos^3\\alpha-3\\cos\\alpha");
    }
  });
  // cos 2x by what else is there
  args.forEach((h, i) => {
    if (Math.round(ratio[i]) !== 2) return;
    const others = replacePart(E, C(h), num(0.123));
    const rest = toPair(others, g);
    if (!rest) return;
    const [ds, dc] = [highest(rest[0], "i"), highest(rest[0], "j")];
    const [a, b] = [bin("^", s, num(2)), bin("^", c, num(2))];
    if (ds && dc && (entries(rest[0]).some((x) => x.i % 2) && entries(rest[0]).some((x) => x.j % 2))) swap(C(h), bin("-", b, a), "\\cos 2\\alpha=\\cos^2\\alpha-\\sin^2\\alpha");
    else if (dc && entries(rest[0]).some((x) => x.j % 2 || !ds)) swap(C(h), bin("-", bin("*", num(2), b), num(1)), "\\cos 2\\alpha=2\\cos^2\\alpha-1");
    else swap(C(h), bin("-", num(1), bin("*", num(2), a)), "\\cos 2\\alpha=1-2\\sin^2\\alpha");
  });
  if (!used.length || parts(E, (x) => isTrig(x) && !same(x.args[0], g)).length) return null;
  const pair = toPair(E, g);
  if (!pair) return null;
  if (!pair[0].size) return ALL;
  notes.say(`${used.length > 1 ? "זהויות" : "זהות"}: ${used.join(", ")}`, zero(E));
  const flat = tidied(pair[0], g);
  const simple = entries(pair[1]).every((x) => !x.i && !x.j);
  notes.say(simple ? "מסדרים" : `כופלים במכנה`, zero(pairExpr(flat, g)));
  return solvePair(flat, g, v, notes);
}

// ---------- the solution ----------

const MARGIN = 1e-9;
const inside = (w: Within, x: number) => (w.low ? x >= w.lo - MARGIN : x > w.lo + MARGIN) && (w.high ? x <= w.hi + MARGIN : x < w.hi - MARGIN);
const familiesTex = (all: readonly Family[], v: string) => {
  const out: string[] = [];
  const rest = [...all];
  while (rest.length) {
    const f = rest.shift()!;
    // x = ±π/3 + 2πk
    const twin = f.period ? rest.findIndex((h) => h.period === f.period && close(angleValue(h.base), -angleValue(f.base))) : -1;
    if (twin >= 0 && f.base.pi + (f.base.part?.k ?? 0) !== 0) {
      const [other] = rest.splice(twin, 1);
      out.push(`${v}=\\pm ${familyTex(angleValue(f.base) > 0 ? f : other)}`);
    } else out.push(`${v}=${familyTex(f)}`);
  }
  return list(out);
};
const near = (a: Angle) => (a.part ? Number(angleValue(a).toFixed(3)) : null);

/** Solves a trigonometric equation: all the solutions, and the ones in the given part of the line. */
export function solveTrig(L: Expr, R: Expr, v: string, within: Within | null = null): Solved {
  const notes = new Notes();
  notes.say("המשוואה", `${tex(L)}=${tex(R)}${within ? `,\\qquad ${within.latex}` : ""}`);
  const D = bin("-", L, R);
  const limits = conditions(D).filter((c) => c.rel === "\\ne ");
  if (conditions(D).length !== limits.length) throw new NoWay("הכלי לא פותר משוואה טריגונומטרית עם שורש או לוגריתם");
  const holds = (x: number) => limits.every((c) => satisfied({ ...c, e: c.e }, at(c.e, v, x))) && Number.isFinite(at(D, v, x));
  if (limits.length) {
    let barred: Family[] | null = null;
    try {
      barred = joined(limits.flatMap((c) => { const out = solveZero(c.e, v, new Notes()); if (out === ALL) throw new NoWay(MESSAGE); return out; }));
    } catch { /* the condition is written as it is */ }
    const shown = limits.map((c) => `${tex(c.e)}\\ne 0`).join(",\\quad ");
    notes.aside("תחום ההגדרה", barred?.length ? `${shown}\\ \\Rightarrow\\ ${barred.map((f) => `${v}\\ne ${familyTex(f)}`).join(",\\ ")}` : shown);
  }
  const found = start(L, R, v, notes);
  if (found === ALL) {
    notes.tell("**המשוואה היא זהות:** היא נכונה לכל $x$ בתחום ההגדרה.".replace("$x$", `$${v}$`));
    return { steps: notes.steps, answer: `${v}\\in\\mathbb{R}`, verified: [0.3, 1.1, 2.9, 4.4].filter(holds).every((x) => close(at(D, v, x), 0)) };
  }

  // solutions that the domain throws away
  const turn = commonPeriod([...found.map((f) => f.period), 2]);
  const wide = found.flatMap((f) => stretched(f, commonPeriod([f.period, turn])));
  const good = wide.filter((f) => holds(angleValue(f.base)));
  const fine = good.filter((f) => Math.abs(at(D, v, angleValue(f.base))) < 1e-7);
  const dropped = joined(wide.filter((f) => !holds(angleValue(f.base))));
  const all = joined(dropped.length || fine.length < good.length ? fine : found);
  if (dropped.length) notes.aside("לא בתחום ההגדרה, ולכן נפסל", `${familiesTex(dropped, v)}\\ \\times`);
  if (!all.length) {
    notes.tell("**אין פתרון.**");
    return { steps: notes.steps, answer: "אין פתרון", verified: complete([]) };
  }
  const general = familiesTex(all, v);
  if (found.length > 1 || dropped.length) notes.say(all.length < found.length ? "מאחדים את הפתרונות. התשובה הכללית" : "התשובה הכללית", general);
  if (all.some((f) => f.period)) notes.tell("בכל מקום $k$ הוא מספר שלם.");
  const parted = all.filter((f) => f.base.part && !Number.isInteger(angleValue(f.base)));
  if (parted.length) notes.aside("בקירוב", parted.map((f) => `${v}\\approx ${near(f.base)}${f.period ? `+${piTex(f.period, "k")}` : ""}`).join(",\\quad "));

  let answer = general;
  if (within) {
    const hits = all.flatMap((f) => valuesIn(f, within.lo, within.hi).filter((a) => inside(within, angleValue(a)))).sort((a, b) => angleValue(a) - angleValue(b));
    for (const f of all) {
      if (!f.period) continue;
      const own = valuesIn(f, within.lo, within.hi).filter((a) => inside(within, angleValue(a)));
      const first = own.length ? Math.round((angleValue(own[0]) - angleValue(f.base)) / (f.period * Math.PI)) : 0;
      if (all.length > 1 || own.length) notes.aside(own.length ? "מציבים ערכי $k$ שנותנים פתרון בתחום" : "אין $k$ שנותן פתרון בתחום", own.length ? `${v}=${familyTex(f)}:\\quad ${own.slice(0, 12).map((a, i) => `k=${first + i}\\Rightarrow ${v}=${angleTex(a)}`).join(",\\ ")}` : `${v}=${familyTex(f)}`);
    }
    if (!hits.length) {
      notes.tell("**אין פתרון בתחום.**");
      answer = "אין פתרון בתחום";
    } else {
      answer = `${v}=${hits.map((a) => (a.part ? `${near(a)}` : angleTex(a))).join(",\\ ")}`.replace("=", hits.some((a) => a.part) ? "\\approx " : "=");
      if (hits.every((a) => a.part)) notes.say("הפתרונות בתחום, בקירוב", answer);
      else notes.say("הפתרונות בתחום", `${v}=${hits.map((a) => (a.part ? `${angleTex(a)}\\approx ${near(a)}` : angleTex(a))).join(",\\ ")}`);
    }
  }
  return { steps: notes.steps, answer, verified: fine.length === good.length && complete(all) };

  /** Every zero on two whole turns is one of the solutions. */
  function complete(list: readonly Family[]): boolean {
    const xs = Array.from({ length: 9001 }, (_, i) => -2 * Math.PI + 0.00137 + (i * 6 * Math.PI) / 9000);
    const f = (x: number) => at(D, v, x);
    const seen = findRoots(f, (x) => (f(x + 1e-5) - f(x - 1e-5)) / 2e-5, xs).filter((x) => holds(x) && Math.abs(f(x)) < 1e-6);
    return seen.every((x) => list.some((g) => { const d = (x - angleValue(g.base)) / (g.period ? g.period * Math.PI : 1); return Math.abs(d - (g.period ? Math.round(d) : 0)) < 2e-4; }));
  }
}

/** The first move: sin x = 1/2 is ready, and everything else goes to one side. */
function start(L: Expr, R: Expr, v: string, notes: Notes): Out {
  if (!hasVariable(L)) return start(R, L, v, notes);
  if (!hasVariable(R)) {
    const w = waveOf(L);
    if (w) {
      const c = constant(evaluate(R, {}) / w.c);
      if (Math.abs(w.c - 1) > 1e-12) notes.say(`מבודדים את ה${NAMES[w.w.fn]}`, `${tex(w.w)}=${tex(c)}`);
      return basic(w.w.fn, w.w.args[0], c, v, notes);
    }
    if (isZero(R)) return solveZero(L, v, notes);
  }
  const terms = total([...termsOf(L), ...termsOf(R, -1)]);
  // two functions that are equal need no zero on the right
  const pair = termsOf(terms).map(waveOf);
  if (pair.length !== 2 || !pair.every(Boolean) || same(pair[0]!.w.args[0], pair[1]!.w.args[0])) notes.say("מעבירים את הכול לאגף אחד", zero(terms));
  return solveZero(terms, v, notes);
}

/** 0 ≤ x ≤ 2π, x ∈ [0, π), or −π < x < π. */
export function readWithin(sides: { a: Expr; b: Expr }, low: boolean, high: boolean, v: string): Within {
  const [lo, hi] = [evaluate(sides.a, {}), evaluate(sides.b, {})];
  if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo >= hi) throw new NoWay("התחום צריך להיות בין שני מספרים, כמו 0≤x≤2π");
  if (hi - lo > 40 * Math.PI) throw new NoWay("התחום גדול מדי");
  const w = (e: Expr) => { const c = asConstant(e, v); const f = c === null ? null : fraction(c / Math.PI, 360); return f && c ? piTex(f[0] / f[1]) : tex(e); };
  return { lo, hi, low, high, latex: `${w(sides.a)}${low ? "\\le " : "<"}${v}${high ? "\\le " : "<"}${w(sides.b)}` };
}
export { holdsValue, reduced };
