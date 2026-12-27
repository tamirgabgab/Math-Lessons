import { limitOf } from "../analysis/asymptotic";
import { exact } from "../analysis/exact";
import { build, factorsOf, isExp, type Item } from "../analysis/factors";
import { cancel, expand } from "../analysis/simplify";
import { constant, degree, fromPoly, hasVariable, scaled, termsOf, toPoly, toRational, total } from "../analysis/poly";
import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { checkLimit } from "../investigate/numeric";
import { at as valueAt, fraction, isolate, isSum, Notes, NoWay, parts, replacePart, tex, wrapped, type Solved } from "./common";
import { derivativeOf, tidyDerivative } from "./derivative";
import { factored } from "./equation";

export interface LimitInput {
  f: Expr;
  v: string;
  /** Where the variable goes, with its exact form. */
  to: Expr | typeof Infinity | -1;
  side: 1 | -1 | null;
}
/** What was found: a number with its form, ±∞, or no limit. */
interface Found {
  n: number;
  e?: Expr;
  none?: boolean;
}
export type Where = { v: string; to: Expr; n: number; side: 1 | -1 | null };

const id = (e: Expr) => JSON.stringify(e);
const INF = "\\infty";
const show = (x: Found): string => {
  if (!Number.isFinite(x.n)) return x.n > 0 ? INF : `-${INF}`;
  const known = exact(x.n);
  return (known.exact ? known.latex : x.e ? tex(x.e) : known.latex)
    .replace(/e\^\{\\frac\{1\}\{2\}\}/g, "\\sqrt{e}")
    .replace(/\\ln\\left\((\d+)\\right\)/g, "\\ln $1");
};
/** A factor in a product: a negative number is in parentheses. */
const factor = (e: Expr) => (e.t === "num" && e.v < 0 ? `\\left(${tex(e)}\\right)` : wrapped(e));
const negative = (e: Expr): Expr => (e.t === "neg" ? e.a : e.t === "num" ? num(-e.v) : { t: "neg", a: e });
const isWave = (e: Expr) => e.t === "call" && (e.fn === "sin" || e.fn === "cos");
const isPower = (e: Expr) => !!isExp(e) || (e.t === "bin" && e.op === "^" && !hasVariable(e.a) && hasVariable(e.b));
const isLn = (e: Expr) => e.t === "call" && /^(ln|lg|log)$/.test(e.fn);

export const arrow = (w: Where) => `\\lim_{${w.v}\\to ${Number.isFinite(w.n) ? `${tex(w.to)}${w.side ? `^{${w.side > 0 ? "+" : "-"}}` : ""}` : w.n > 0 ? INF : `-${INF}`}}`;
export const bodyOf = (e: Expr) => (isSum(e) || e.t === "neg" ? `\\left(${tex(e)}\\right)` : ` ${tex(e)}`);
/** 0 over 0, or ∞ over ∞. */
export const undecided = (a: number | "none" | null, b: number | "none" | null) => (a === 0 && b === 0) || (typeof a === "number" && typeof b === "number" && !Number.isFinite(a) && !Number.isFinite(b));

class Solver {
  notes = new Notes();
  private fresh = true;
  /** L'Hôpital's rule at once, also where there is a shorter way. */
  constructor(private hopital: boolean) {}
  used = false;
  private rounds = 0;
  private seen = new Set<string>();

  private lim(w: Where, body: string, sum = true) {
    return `${arrow(w)}${sum ? body : ` ${body}`}`;
  }
  /** The next line of the chain. */
  private line(why: string, latex: string) {
    this.notes.say(why, `${this.fresh ? "" : "="}${latex}`);
    this.fresh = false;
  }
  private pending = "";
  private write(why: string, w: Where, e: Expr) {
    // "= lim 2" says nothing: only its value is written
    if (!hasVariable(e) && !this.fresh) {
      this.pending = why;
      return;
    }
    this.line(why, this.lim(w, bodyOf(e)));
  }
  private end(why: string, x: Found, before = ""): Found {
    this.line(this.pending || why, before ? `${before}=${show(x)}` : show(x));
    this.pending = "";
    return x;
  }

  // ---------- what the engine knows ----------

  /** The value of a part, from the side (or both sides). null when it isn't known or the sides differ. */
  size(e: Expr, w: Where): number | "none" | null {
    if (!hasVariable(e)) return evaluate(e, {});
    const from = (side: 1 | -1) => {
      try {
        return limitOf(e, w.v, { at: w.n, side });
      } catch {
        return null;
      }
    };
    if (!Number.isFinite(w.n)) return from(1);
    if (w.side) return from(w.side);
    const [r, l] = [from(1), from(-1)];
    if (r === null || l === null) return null;
    return r === l || (typeof r === "number" && typeof l === "number" && Math.abs(r - l) < 1e-9) ? r : "none";
  }
  /** f(a), when f is continuous there. */
  private direct(e: Expr, w: Where): Found | null {
    if (!Number.isFinite(w.n)) return null;
    const y = valueAt(e, w.v, w.n);
    if (!Number.isFinite(y)) return null;
    // 0^0
    if (parts(e, (x) => x.t === "bin" && x.op === "^" && hasVariable(x.a) && hasVariable(x.b)).some((x) => Math.abs(valueAt((x as Extract<Expr, { t: "bin" }>).a, w.v, w.n)) < 1e-12)) return null;
    const near = (w.side ? [w.side] : [1, -1]).map((s) => valueAt(e, w.v, w.n + s * 1e-7 * (1 + Math.abs(w.n))));
    if (!near.every((z) => Math.abs(z - y) < 1e-3 * (1 + Math.abs(y)))) return null;
    // a hidden 0/0, such as sin(π)/(x − π)
    const clean = Math.abs(y) < 1e-12 ? 0 : y;
    if (parts(e, (x) => x.t === "bin" && x.op === "/" && hasVariable(x.b)).some((x) => Math.abs(valueAt((x as Extract<Expr, { t: "bin" }>).b, w.v, w.n)) < 1e-12)) return null;
    return { n: clean, e: substitute(e, w.v, w.to) };
  }

  // ---------- the way ----------

  first(f: Expr, w: Where): Found | null {
    this.write("הגבול", w, f);
    return this.go(f, w, 0);
  }

  /** A limit inside the solution, on lines of its own. */
  private inner(e: Expr, w: Where, why: string, depth: number, explicit = ""): Found | null {
    this.fresh = true;
    if (explicit) this.line(why, `${this.lim(w, ` ${explicit}`)}${hasVariable(e) && explicit !== tex(e) ? `=${this.lim(w, bodyOf(e))}` : ""}`);
    else this.write(why, w, e);
    const out = this.go(e, w, depth + 1);
    this.fresh = true;
    return out;
  }

  private go(f: Expr, w: Where, depth: number): Found | null {
    if (depth > 6) return null;
    if (!hasVariable(f)) return this.end("הביטוי קבוע", { n: evaluate(f, {}), e: f });
    const here = this.direct(f, w);
    if (here) {
      const put = tex(here.e!);
      return this.end(`הפונקציה רציפה בנקודה, ולכן מציבים $${w.v}=${tex(w.to)}$`, here, put !== show(here) && put.length < 70 ? put : "");
    }
    if (Number.isFinite(w.n) && !w.side) {
      const [r, l] = [this.size(f, { ...w, side: 1 }), this.size(f, { ...w, side: -1 })];
      const differ = r !== null && l !== null && r !== l && !(typeof r === "number" && typeof l === "number" && Math.abs(r - l) < 1e-9);
      const abs = parts(f, (x) => x.t === "call" && x.fn === "abs" && Math.abs(valueAt(x, w.v, w.n)) < 1e-12).length > 0;
      if ((differ || abs) && r !== "none" && l !== "none") return this.sides(f, w, depth);
    }
    // (x − 3)/((x − 3)(√x + 2))
    const short = simplest(f);
    if (!isSum(f) && tex(short).length < tex(f).length - 6 && count(short) < count(f)) {
      this.write("מצמצמים", w, short);
      return this.go(short, w, depth + 1);
    }
    // ln(x + 1) − ln x
    const logs = isSum(f) ? termsOf(f).map(factorsOf) : [];
    if (logs.length && logs.every((t) => t.items.length === 1 && t.items[0].power === 1 && tex(t.items[0].base).startsWith("\\ln") && Number.isInteger(t.c))) {
      const inside = build(1, logs.map((t) => ({ base: (t.items[0].base as Extract<Expr, { t: "call" }>).args[0], power: t.c })));
      const next = call("ln", toRational(inside, w.v) ? tidyRational(inside, w.v) : simplest(inside));
      this.write("חוקי הלוגריתמים: הפרש הוא לוגריתם של מנה, וסכום הוא לוגריתם של מכפלה", w, next);
      return this.go(next, w, depth + 1);
    }
    const abs = parts(f, (x) => x.t === "call" && x.fn === "abs" && hasVariable(x))[0] as Extract<Expr, { t: "call" }> | undefined;
    if (abs) {
      const near = Number.isFinite(w.n) ? w.n + (w.side ?? 1) * 1e-6 : w.n * 1e6 || Math.sign(w.n) * 1e6;
      const positive = valueAt(abs.args[0], w.v, Number.isFinite(near) ? near : Math.sign(w.n) * 1e6) > 0;
      const g = replacePart(f, abs, positive ? abs.args[0] : tidySum(negative(abs.args[0]), w.v));
      this.write(`קרוב לגבול $${tex(abs.args[0])}${positive ? ">" : "<"}0$, ולכן הערך המוחלט ${positive ? "יורד" : "הופך את הסימן"}`, w, g);
      return this.go(g, w, depth + 1);
    }

    const single = factorsOf(f);
    if (single.items.length === 1 && single.items[0].base.t === "bin" && single.items[0].base.op === "^" && hasVariable(single.items[0].base.a) && hasVariable(single.items[0].base.b)) return this.power(f, w, depth);
    const swing = this.sandwich(f, w);
    if (swing) return swing;
    if (this.hopital) {
      const ready = this.infinite(f, w) ?? (Number.isFinite(w.n) ? null : this.obvious(f, w)) ?? this.rule(f, w, depth) ?? this.through(f, w, depth);
      if (ready) return ready;
    }
    if (Number.isFinite(w.n))
      return this.infinite(f, w) ?? this.reduce(f, w, depth) ?? this.together(f, w, depth) ?? this.conjugate(f, w, depth) ?? this.famous(f, w) ?? this.through(f, w, depth) ?? this.rule(f, w, depth);
    if (f.t === "call" && f.fn === "sqrt" && toRational(f.args[0], w.v) && !toPoly(f.args[0], w.v)) return this.through(f, w, depth);
    const { top, bottom } = split(f);
    const strong = [top, bottom].map((e) => factorsOf(e).items);
    if (strong.every((x) => x.length === 1) && strong.some(([i]) => isPower(i.base)) && strong.some(([i]) => i.base.t === "var" && i.power > 2)) {
      this.form(f, w);
      return this.order(f, w);
    }
    return this.obvious(f, w) ?? this.conjugate(f, w, depth) ?? this.divide(f, w) ?? this.leading(f, w) ?? this.famous(f, w) ?? this.through(f, w, depth) ?? this.rule(f, w, depth) ?? this.order(f, w);
  }

  /** Each side alone. */
  private sides(f: Expr, w: Where, depth: number): Found | null {
    const hopital = this.hopital;
    const [r, l] = ([1, -1] as const).map((side) => {
      [this.hopital, this.rounds] = [hopital, 0];
      this.seen.clear();
      return this.inner(f, { ...w, side }, side > 0 ? "בודקים מכל צד בנפרד. מימין" : "משמאל", depth);
    });
    if (!r || !l) return null;
    if (!r.none && !l.none && (r.n === l.n || Math.abs(r.n - l.n) < 1e-9)) {
      this.notes.say("שני הגבולות החד־צדדיים שווים", `${this.lim(w, bodyOf(f))}=${show(r)}`);
      return r;
    }
    this.notes.say("הגבולות החד־צדדיים שונים, ולכן הגבול לא קיים", `${show(r)}\\ne ${show(l)}`);
    return { n: NaN, none: true };
  }

  /** A number over something that tends to zero. */
  private infinite(f: Expr, w: Where): Found | null {
    if (!Number.isFinite(w.n)) return null;
    const { top, bottom } = split(f);
    const [n, d] = [this.size(top, w), this.size(bottom, w)];
    if (typeof n !== "number" || n === 0 || d !== 0) {
      const all = this.size(f, w);
      // ln x at 0
      if (typeof all === "number" && !Number.isFinite(all) && factorsOf(f).items.length === 1 && isLn(factorsOf(f).items[0].base)) return this.end("כשמה שבתוך הלוגריתם שואף לאפס, הלוגריתם שואף ל-$-\\infty$", { n: all });
      return null;
    }
    const all = this.size(f, w);
    if (typeof all !== "number" || Number.isFinite(all)) return null;
    const sign = (all > 0) === (n > 0) ? "+" : "-";
    return this.end(`המונה שואף ל-$${show({ n })}$, והמכנה שואף לאפס דרך ערכים ${sign === "+" ? "חיוביים" : "שליליים"}`, { n: all }, `\\left[\\frac{${show({ n })}}{0^{${sign}}}\\right]`);
  }

  /** Factoring and cancelling the polynomials. */
  private reduce(f: Expr, w: Where, depth: number): Found | null {
    const { c, items } = factorsOf(f);
    const poly = items.filter((i) => toPoly(i.base, w.v) && Number.isInteger(i.power));
    const rest = items.filter((i) => !poly.includes(i));
    const r = toRational(build(1, poly), w.v);
    if (!r || degree(r[1]) < 1 || degree(r[0]) < 1) return null;
    const short = cancel(bin("/", fromPoly(r[0], w.v), fromPoly(r[1], w.v)), w.v);
    const s = toRational(short, w.v)!;
    if (degree(s[1]) >= degree(r[1])) return null;
    this.form(f, w);
    const both = bin("/", factored(r[0], w.v), factored(r[1], w.v));
    const other = build(c, rest);
    const join = (e: Expr) => (rest.length || Math.abs(c - 1) > 1e-12 ? merge(other, e) : e);
    const open = join(both);
    if (tex(open) !== tex(f)) this.write("מפרקים לגורמים", w, open);
    const simple = degree(s[1]) < 1 ? fromPoly(s[0].map((x) => x / s[1][0]), w.v) : bin("/", factored(s[0], w.v), factored(s[1], w.v));
    const next = join(simple);
    this.write("מצמצמים את הגורם המשותף", w, next);
    return this.go(next, w, depth + 1);
  }

  /** ∞ − ∞ at a point: one fraction. */
  private together(f: Expr, w: Where, depth: number): Found | null {
    if (!isSum(f)) return null;
    const list = termsOf(f).map((t) => factorsOf(t));
    if (!list.some((t) => t.items.some((i) => i.power < 0))) return null;
    const down = new Map<string, Item>();
    for (const t of list) for (const i of t.items) if (i.power < 0) {
      const old = down.get(id(i.base));
      if (!old || -i.power > old.power) down.set(id(i.base), { base: i.base, power: -i.power });
    }
    const r = toRational(f, w.v);
    this.notes.aside("בהצבה מתקבל ביטוי לא מוגדר", "\\left[\\infty-\\infty\\right]");
    const next = r
      ? tidyRational(f, w.v)
      : bin("/", total(list.map((t) => {
          const all = t.items.map((i) => ({ ...i }));
          for (const d of down.values()) {
            const same = all.find((i) => id(i.base) === id(d.base));
            if (same) same.power += d.power;
            else all.push({ ...d });
          }
          return build(t.c, all.filter((i) => i.power !== 0));
        })), build(1, [...down.values()]));
    this.write("מכנה משותף", w, next);
    return this.go(next, w, depth + 1);
  }

  /** (√(x+1) − 2)/(x − 3), or √(x²+x) − x: multiplying by the conjugate. */
  private conjugate(f: Expr, w: Where, depth: number): Found | null {
    const { c, items } = factorsOf(f);
    const own = items.find((i) => Math.abs(i.power) === 1 && isSum(i.base) && parts(i.base, (x) => x.t === "call" && x.fn === "sqrt" && hasVariable(x)).length);
    if (!own) return null;
    const roots = parts(own.base, (x) => x.t === "call" && x.fn === "sqrt" && hasVariable(x));
    const one = isolate(own.base, roots[0]);
    if (!one || !one.rest.length) return null;
    const A = scaled(one.c, roots[0]);
    const B = total(one.rest);
    const zero = this.size(own.base, w) === 0;
    const [a, b] = [this.size(A, w), this.size(B, w)];
    const clash = typeof a === "number" && typeof b === "number" && !Number.isFinite(a) && !Number.isFinite(b) && Math.sign(a) !== Math.sign(b);
    if (!zero && !clash) return null;
    if (Number.isFinite(w.n) ? !zero : !clash) return null;
    const conj = one.c > 0 ? bin("+", A, negative(B).t === "neg" ? negative(B) : tidySum(negative(B), w.v)) : bin("-", tidySum(B, w.v), A);
    const sign = one.c > 0 ? 1 : -1;
    const p = tidySum(total(expand(bin("-", squared(A), bin("^", B, num(2)))).map((t) => scaled(sign * sign, t))), w.v);
    // (A + B)(A − B) = A² − B², and for B − (−A) the sign turns
    const product = one.c > 0 ? p : tidySum(negative(p), w.v);
    if (!toPoly(product, w.v)) return null;
    if (!clash || items.length === 1) this.form(f, w, clash ? "\\infty-\\infty" : undefined);
    const others = items.filter((i) => i !== own);
    const [up, down] = own.power > 0 ? [[own.base, conj], [conj]] : [[conj], [own.base, conj]];
    const o = split(build(c, others));
    const text = (list: Expr[]) => list.map((e) => `\\left(${tex(e)}\\right)`).join("");
    const side = (e: Expr, list: Expr[]) => (e.t === "num" && e.v === 1 ? (list.length === 1 ? tex(list[0]) : text(list)) : `${wrapped(e)}${text(list)}`);
    this.line("כופלים ומחלקים בצמוד", this.lim(w, ` \\frac{${side(o.top, up)}}{${side(o.bottom, down)}}`));
    const next = own.power > 0 ? merge(build(c, others), bin("/", product, conj)) : merge(build(c, others), bin("/", conj, product));
    this.write("נוסחת הכפל המקוצר $(a-b)(a+b)=a^2-b^2$", w, next);
    return this.go(next, w, depth + 1);
  }

  /** sin t/t, (e^t − 1)/t, ln(1 + t)/t, (1 − cos t)/t² and the like. */
  private famous(f: Expr, w: Where): Found | null {
    const { c, items } = factorsOf(f);
    if (this.size(f, w) === null) return null;
    let constantPart = c;
    const known: { latex: string; k: Expr; power: number; law: string }[] = [];
    const rest: Item[] = [];
    for (const i of items) {
      const hit = Number.isInteger(i.power) ? this.known(i.base, w) : null;
      if (!hit) {
        rest.push(i);
        continue;
      }
      constantPart *= hit.c ** i.power;
      const [n, d] = [hit.shape, hit.over];
      known.push({ latex: i.power > 0 ? `\\frac{${tex(n)}}{${tex(d)}}` : `\\frac{${tex(d)}}{${tex(n)}}`, k: hit.k, power: i.power, law: hit.law });
      rest.push({ base: d, power: i.power });
    }
    // without anything to divide by there is nothing to use them for
    if (!known.length || items.length < 2 || (Number.isFinite(w.n) && !items.some((i) => i.power < 0))) return null;
    const joined = factorsOf(build(1, rest));
    const left = cancel(build(constantPart * joined.c, joined.items), w.v);
    const far = this.size(left, w);
    const y: Found | null = !hasVariable(left) ? { n: evaluate(left, {}), e: left } : (this.direct(left, w) ?? (typeof far === "number" && (!Number.isFinite(far) || !Number.isFinite(w.n)) ? { n: far } : null));
    if (!y) return null;
    this.form(f, w);
    const laws = [...new Set(known.map((k) => k.law))];
    const lines = known.map((k) => (Math.abs(k.power) === 1 ? k.latex : `\\left(${k.latex}\\right)^{${Math.abs(k.power)}}`)).join("\\cdot ");
    const leftTex = left.t === "num" && left.v === 1 ? "" : `\\cdot ${factor(left)}`;
    if (lines + leftTex !== tex(f)) this.line(`מסדרים לפי ${laws.length > 1 ? "הגבולות הידועים" : "הגבול הידוע"} ${laws.map((x) => `$${x}$`).join(", ")}`, this.lim(w, ` ${lines}${leftTex}`));
    const k = known.reduce<Expr>((p, x) => (evaluate(x.k, {}) === 1 ? p : bin("*", p, bin("^", x.k, num(x.power)))), num(1));
    const value = known.reduce((p, x) => p * evaluate(x.k, {}) ** x.power, 1) * y.n;
    const factors = [...known.map((x) => (Math.abs(x.power) === 1 ? show({ n: evaluate(x.k, {}) ** x.power, e: x.k }) : `${wrapped(x.k)}^{${x.power}}`)), ...(leftTex ? [/^-/.test(show(y)) ? `\\left(${show(y)}\\right)` : show(y)] : [])];
    return this.end(lines + leftTex === tex(f) ? `לפי הגבול הידוע ${laws.map((x) => `$${x}$`).join(", ")}` : "מציבים את הגבולות", { n: value, e: y.e && bin("*", k, y.e) }, factors.length > 1 ? factors.join("\\cdot ") : "");
  }

  private known(b: Expr, w: Where): { c: number; shape: Expr; over: Expr; k: Expr; law: string } | null {
    const zero = (g: Expr) => this.size(g, w) === 0;
    if (b.t === "call" && /^(sin|tan|asin|atan)$/.test(b.fn) && zero(b.args[0])) {
      const name = { sin: "\\sin", tan: "\\tan", asin: "\\arcsin", atan: "\\arctan" }[b.fn as "sin"];
      return { c: 1, shape: b, over: b.args[0], k: num(1), law: `\\lim_{t\\to 0}\\frac{${name} t}{t}=1` };
    }
    if (b.t === "call" && b.fn === "ln" && this.size(b.args[0], w) === 1) {
      const less = bin("-", b.args[0], num(1));
      const g = toRational(less, w.v) ? tidyRational(less, w.v) : tidySum(less, w.v);
      return { c: 1, shape: b, over: g, k: num(1), law: "\\lim_{t\\to 0}\\frac{\\ln(1+t)}{t}=1" };
    }
    if (!isSum(b)) return null;
    const terms = termsOf(b);
    if (terms.length !== 2) return null;
    const [free, own] = hasVariable(terms[0]) ? [terms[1], terms[0]] : [terms[0], terms[1]];
    if (hasVariable(free)) return null;
    const f = factorsOf(own);
    if (f.items.length !== 1 || f.items[0].power !== 1 || Math.abs(f.c + evaluate(free, {})) > 1e-12) return null;
    const h = f.items[0].base;
    if (h.t === "call" && h.fn === "cos" && zero(h.args[0])) return { c: -f.c, shape: bin("-", num(1), h), over: bin("^", h.args[0], num(2)), k: bin("/", num(1), num(2)), law: "\\lim_{t\\to 0}\\frac{1-\\cos t}{t^2}=\\frac{1}{2}" };
    const e = isExp(h);
    if (e && zero(e)) return { c: f.c, shape: bin("-", h, num(1)), over: e, k: num(1), law: "\\lim_{t\\to 0}\\frac{e^t-1}{t}=1" };
    if (isPower(h) && h.t === "bin" && zero(h.b)) return { c: f.c, shape: bin("-", h, num(1)), over: h.b, k: call("ln", h.a), law: "\\lim_{t\\to 0}\\frac{a^t-1}{t}=\\ln a" };
    return null;
  }

  /** f^g through e. */
  private power(f: Expr, w: Where, depth: number): Found | null {
    const { c, items } = factorsOf(f);
    const { a, b } = items[0].base as Extract<Expr, { t: "bin" }>;
    const g = items[0].power === 1 ? b : scaled(items[0].power, b);
    const [x, y] = [this.size(a, w), this.size(g, w)];
    const unit = x === 1 && !Number.isFinite(this.absSize(g, w));
    if (typeof x !== "number" || (typeof y !== "number" && !unit)) return null;
    this.notes.aside("בהצבה מתקבל ביטוי לא מוגדר", `\\left[${unit ? `1^{\\infty}` : `${show({ n: x })}^{${show({ n: y as number })}}`}\\right]`);
    const less = bin("-", a, num(1));
    const t = toRational(less, w.v) ? tidyRational(less, w.v) : tidySum(less, w.v);
    const inside = unit ? bin("*", t, g) : bin("*", g, call("ln", a));
    const L = this.inner(toRational(inside, w.v) ? tidyRational(inside, w.v) : simplest(inside), w, unit ? "גבול מהצורה $1^{\\infty}$: אם $f\\to 1$ ו-$g\\to\\infty$, אז $\\lim f^g=e^{\\lim (f-1)g}$. מחשבים את המעריך" : "כותבים $f^g=e^{g\\ln f}$, ומחשבים את גבול המעריך", depth, unit ? `\\left(${tex(a)}-1\\right)\\cdot ${wrapped(g)}` : "");
    if (!L || L.none) return null;
    const value = c * Math.exp(L.n);
    const out: Found = { n: value, e: scaled(c, bin("^", { t: "const", name: "e" }, L.e && Number.isFinite(L.n) ? asExpr(L) : num(L.n))) };
    this.notes.say("חוזרים לגבול המקורי", `${this.lim(w, bodyOf(f))}=${Math.abs(c - 1) > 1e-12 ? `${tex(constant(c))}\\cdot ` : ""}e^{${show(L)}}${show(out) === `e^{${show(L)}}` ? "" : `=${show(out)}`}`);
    this.fresh = false;
    return out;
  }

  /** A bounded wave times something that tends to zero. */
  private sandwich(f: Expr, w: Where): Found | null {
    const { c, items } = factorsOf(f);
    const wave = items.filter((i) => i.power > 0 && isWave(i.base) && !Number.isFinite(this.absSize((i.base as Extract<Expr, { t: "call" }>).args[0], w)));
    if (!wave.length) {
      return null;
    }
    const others = build(c, items.filter((i) => !wave.includes(i)));
    if (!hasVariable(others)) {
      if (!items.every((i) => wave.includes(i))) return null;
      this.notes.tell(`הביטוי ממשיך להתנדנד בין ערכים שונים ולא מתקרב למספר אחד, ולכן **הגבול לא קיים**.`);
      return { n: NaN, none: true };
    }
    const y = this.size(others, w);
    if (y !== 0) return null;
    const name = tex(build(1, wave));
    this.notes.aside("כלל הסנדוויץ': הסינוס והקוסינוס חסומים", `\\left|${name}\\right|\\le 1\\ \\Rightarrow\\ \\left|${tex(f)}\\right|\\le \\left|${tex(others)}\\right|\\to 0`);
    return this.end("פונקציה חסומה כפול פונקציה ששואפת לאפס", { n: 0 });
  }
  private absSize(e: Expr, w: Where): number {
    const from = (side: 1 | -1) => this.size(e, { ...w, side });
    const [r, l] = Number.isFinite(w.n) ? [from(w.side ?? 1), from(w.side ?? -1)] : [this.size(e, w), 0];
    return [r, l].some((x) => typeof x === "number" && !Number.isFinite(x)) ? Infinity : 0;
  }

  // ---------- at infinity ----------

  /** Nothing is undefined: every factor goes its own way. */
  private obvious(f: Expr, w: Where): Found | null {
    const list = termsOf(f);
    if (list.length > 1) {
      const sizes = list.map((t) => (t.t === "neg" ? minus(this.size(t.a, w)) : this.size(t, w)));
      if (!sizes.every((s) => typeof s === "number") || !list.every((t) => this.clear(t, w))) return null;
      const ns = sizes as number[];
      const up = ns.some((n) => n === Infinity);
      const down = ns.some((n) => n === -Infinity);
      if (up && down) return null;
      const n = up ? Infinity : down ? -Infinity : ns.reduce((a, b) => a + b, 0);
      return this.end("כל איבר שואף לגבול משלו", { n, e: Number.isFinite(n) ? total(list.filter((_, i) => ns[i] !== 0).map((t, i) => (hasVariable(t) ? constant(ns[i]) : t))) : undefined }, ns.map((x, i) => (i && x >= 0 ? `+${show({ n: x })}` : show({ n: x }))).join(""));
    }
    if (!this.clear(f, w)) return null;
    const n = this.size(f, w);
    if (typeof n !== "number") return null;
    const { top, bottom } = split(f);
    const d = this.size(bottom, w);
    if (typeof d === "number" && !Number.isFinite(d)) return this.end("המכנה שואף לאינסוף והמונה חסום", { n: 0 });
    void top;
    return this.end(n === 0 ? "הביטוי שואף לאפס" : Number.isFinite(n) ? "עוברים לגבול" : "הביטוי שואף לאינסוף", { n });
  }
  /** No 0·∞ and no ∞/∞ among the factors, and every factor is simple. */
  private clear(e: Expr, w: Where): boolean {
    if (!hasVariable(e)) return true;
    const { items } = factorsOf(e);
    const sizes = items.map((i) => {
      if (i.base.t !== "var" && !isPower(i.base) && !(i.base.t === "call" && (i.base.args[0].t === "var" || toPoly(i.base.args[0], w.v))) && !toPoly(i.base, w.v)) return null;
      return this.size(build(1, [i]), w);
    });
    if (sizes.some((s) => typeof s !== "number")) return false;
    const big = sizes.some((s) => !Number.isFinite(s as number));
    return !(big && sizes.some((s) => s === 0));
  }

  /** Dividing the numerator and the denominator by the strongest term of the denominator. */
  private divide(f: Expr, w: Where): Found | null {
    const { top, bottom } = split(f);
    if (!hasVariable(bottom)) return null;
    const [n, d] = [top, bottom].map((e) => termsOf(e).flatMap((t) => (parts(t, (x) => x.t === "call" && x.fn === "sqrt").length ? [t] : expand(t))));
    if (n.length + d.length < 3 && !parts(f, (x) => x.t === "call" && x.fn === "sqrt").length) return null;
    const all = [...n, ...d];
    const x = variable(w.v);
    const sign = w.n < 0 ? -1 : 1;

    // powers of x, roots of polynomials and bounded waves
    const order = (t: Expr): number | null => {
      const { items } = factorsOf(t);
      let k = 0;
      for (const i of items) {
        const p = toPoly(i.base, w.v);
        if (p) k += degree(p) * i.power;
        else if (isWave(i.base) && i.power > 0) k += 0;
        else return null;
      }
      return k;
    };
    const orders = all.map(order);
    if (orders.every((k) => k !== null)) {
      const k = Math.max(...orders.slice(n.length) as number[]);
      if (k <= 0) return null;
      const lift = (t: Expr): Expr => {
        const { c, items } = factorsOf(t);
        let coefficient = c;
        let power = -k;
        const kept: Item[] = [];
        for (const i of items) {
          const p = toPoly(i.base, w.v);
          if (!p) kept.push(i);
          else if (i.base.t === "var") power += i.power;
          else {
            const m = degree(p);
            power += m * i.power;
            // √(x²) is |x|
            if (sign < 0 && !Number.isInteger(i.power) && (m / 2) % 2 === 1) coefficient *= -1;
            kept.push({ base: total(p.map((a, j) => scaled(a, j === m ? num(1) : bin("/", num(1), bin("^", x, num(m - j))))).reverse().filter((_, j) => p[m - j] !== 0).map(flatPower)), power: i.power });
          }
        }
        return build(coefficient, [...kept, ...(power ? [{ base: x, power }] : [])]);
      };
      const [up, down] = [total(n.map(lift)), total(d.map(lift))];
      this.form(f, w);
      const by = k === 1 ? w.v : k === 0.5 ? `\\sqrt{${w.v}}` : `${w.v}^{${Number.isInteger(k) ? k : tex(constant(k))}}`;
      const root = parts(f, (e) => e.t === "call" && e.fn === "sqrt" && hasVariable(e)).length > 0;
      this.write(`מחלקים מונה ומכנה ב-$${by}$${root ? `. בתוך השורש מחלקים ב-$${w.v}${k === 0.5 ? "" : `^{${2 * k}}`}$${sign < 0 ? `, וכש-$${w.v}<0$ מתקיים $\\sqrt{${w.v}^2}=-${w.v}$` : ""}` : ""}`, w, bin("/", up, down));
      return this.close(up, down, w);
    }

    // exponentials
    if (all.every((t) => factorsOf(t).items.every((i) => isPower(i.base)))) {
      const rate = (t: Expr) => factorsOf(t).items.reduce((s, i) => {
        const e = isExp(i.base);
        const p = toPoly(e ?? (i.base as Extract<Expr, { t: "bin" }>).b, w.v);
        return p && degree(p) === 1 ? s + i.power * p[1] * (e ? 1 : Math.log(evaluate((i.base as Extract<Expr, { t: "bin" }>).a, {}))) : NaN;
      }, 0);
      const rates = d.map(rate);
      const strongest = d[rates.map((r) => r * sign).reduce((b, r, i, l) => (r > l[b] ? i : b), 0)];
      if (![...rates, ...n.map(rate)].every(Number.isFinite) || rate(strongest) * sign <= 0) return null;
      const by = build(1, factorsOf(strongest).items);
      const over = (t: Expr): Expr => ratioOfPowers(t, by, w.v);
      const [up, down] = [total(n.map(over)), total(d.map(over))];
      this.form(f, w);
      this.write(`מחלקים מונה ומכנה בביטוי הדומיננטי $${tex(by)}$`, w, bin("/", up, down));
      return this.close(up, down, w);
    }
    return null;
  }
  private close(up: Expr, down: Expr, w: Where): Found | null {
    const [a, b] = [this.size(up, w), this.size(down, w)];
    if (typeof a !== "number" || typeof b !== "number" || (a === 0 && b === 0) || (!Number.isFinite(a) && !Number.isFinite(b))) return null;
    const n = this.size(bin("/", up, down), w);
    if (typeof n !== "number") return null;
    const why = Number.isFinite(a) ? "כל האיברים שהמכנה שלהם גדל שואפים לאפס" : "המונה גדל בלי גבול, והמכנה שואף למספר";
    const before = `\\frac{${show({ n: a })}}{${show({ n: b })}}`;
    return this.end(why, { n }, Number.isFinite(a) && b !== 1 && before !== show({ n }) ? before : "");
  }

  /** ∞ − ∞ without a root: the strongest term is taken out. */
  private leading(f: Expr, w: Where): Found | null {
    if (!isSum(f)) return null;
    const list = termsOf(f);
    const strongest = list.find((t) => list.every((s) => s === t || this.size(bin("/", s, t), w) === 0));
    if (!strongest) return null;
    const n = this.size(strongest, w);
    if (typeof n !== "number" || Number.isFinite(n)) return null;
    const p = toPoly(f, w.v);
    const inside = total([num(1), ...list.filter((t) => t !== strongest).map((t) => {
      const q = factorsOf(bin("/", t, strongest));
      return build(q.c, q.items);
    })]);
    const m = strongest.t === "neg" ? `-${tex(strongest.a)}` : tex(strongest);
    this.notes.aside("בהצבה מתקבל ביטוי לא מוגדר", "\\left[\\infty-\\infty\\right]");
    this.line("מוציאים את האיבר הדומיננטי מחוץ לסוגריים", this.lim(w, ` ${m}\\left(${tex(inside)}\\right)`));
    return this.end(p ? "הסוגריים שואפים ל-1, והחזקה הגבוהה קובעת" : "הסוגריים שואפים ל-1, והאיבר הדומיננטי קובע", { n });
  }

  /** A continuous function of something that has a limit. */
  private through(f: Expr, w: Where, depth: number): Found | null {
    const { c: c0, items } = factorsOf(f);
    const c = f.t === "call" ? 1 : c0;
    const [i] = items;
    const b = i.base;
    let g: Expr;
    let h: (y: number) => number;
    let write: (e: Expr) => Expr;
    if (f.t === "call" && f.fn === "sqrt") [g, h, write] = [f.args[0], Math.sqrt, (e) => call("sqrt", e)];
    else if (items.length !== 1) return null;
    else if (i.power !== 1 && !isPower(b)) [g, h, write] = [b, (y) => y ** i.power, (e) => build(1, [{ base: e, power: i.power }])];
    else if (isPower(b)) {
      const e = isExp(b);
      const base: Expr = e ? { t: "const", name: "e" } : (b as Extract<Expr, { t: "bin" }>).a;
      [g, h, write] = [e ?? (b as Extract<Expr, { t: "bin" }>).b, (y) => evaluate(base, {}) ** y, (x) => bin("^", base, x)];
    } else if (b.t === "call" && /^(ln|sin|cos|atan|tan|lg)$/.test(b.fn)) [g, h, write] = [b.args[0], (y) => (b.fn === "atan" && !Number.isFinite(y) ? (Math.sign(y) * Math.PI) / 2 : evaluate(call(b.fn, num(y)), {})), (e) => call(b.fn, e)];
    else return null;
    if (g.t === "var" || (!Number.isFinite(w.n) && toPoly(g, w.v))) return null;
    const mark = this.notes.steps.length;
    const L = this.inner(g, w, "הפונקציה החיצונית רציפה, ולכן מחשבים קודם את הגבול שבפנים", depth);
    const y = L && !L.none ? c * h(L.n) : NaN;
    if (!L || Number.isNaN(y)) {
      this.notes.steps.length = mark;
      this.fresh = false;
      return null;
    }
    const out: Found = { n: y, e: Number.isFinite(L.n) ? scaled(c, write(asExpr(L))) : undefined };
    this.notes.say("חוזרים לגבול המקורי", `${this.lim(w, bodyOf(f))}=${show(out)}`);
    this.fresh = false;
    return out;
  }

  /** L'Hôpital's rule. */
  private rule(f: Expr, w: Where, depth: number): Found | null {
    if (++this.rounds > 5 || tex(f).length > 220) return null;
    let { top, bottom } = split(f);
    let [n, d] = [this.size(top, w), this.size(bottom, w)];
    if (!undecided(n, d)) {
      // 0·∞: the logarithm stays above
      const { c, items } = factorsOf(f);
      if (items.length < 2 || isSum(f)) return null;
      const big = items.filter((i) => { const s = this.size(build(1, [i]), w); return typeof s === "number" && !Number.isFinite(s); });
      const small = items.filter((i) => this.size(build(1, [i]), w) === 0);
      if (!big.length || !small.length) return null;
      const ln = items.filter((i) => isLn(i.base) && i.power > 0);
      const above = ln.length ? items.filter((i) => ln.includes(i)) : items.filter((i) => !small.includes(i));
      const below = items.filter((i) => !above.includes(i)).map((i) => ({ ...i, power: -i.power }));
      [top, bottom] = [build(c, above), build(1, below)];
      [n, d] = [this.size(top, w), this.size(bottom, w)];
      if (!undecided(n, d)) return null;
      this.notes.aside("בהצבה מתקבל ביטוי לא מוגדר", "\\left[0\\cdot\\infty\\right]");
      this.write("כותבים כמנה", w, { t: "bin", op: "/", a: top, b: bottom });
    }
    const [a, b] = [top, bottom].map((e) => tidyDerivative(derivativeOf(e, w.v), w.v));
    if (!hasVariable(b) && Math.abs(evaluate(b, {})) < 1e-14) return null;
    this.used = true;
    this.form(f, w, n === 0 ? "\\frac{0}{0}" : "\\frac{\\infty}{\\infty}");
    this.write("כלל לופיטל: גוזרים את המונה ואת המכנה, כל אחד בנפרד", w, { t: "bin", op: "/", a, b });
    const next = tidyDerivative(bin("/", a, b), w.v);
    const plain = tex({ t: "bin", op: "/", a, b });
    const id0 = tex(next);
    if (this.seen.has(id0)) {
      this.notes.tell("לופיטל חוזר כאן על אותו ביטוי ולא מתקדם. ממשיכים בדרך אלגברית.");
      this.hopital = false;
      this.rounds = 9;
      return this.go(next, w, depth + 1);
    }
    this.seen.add(id0).add(tex(f));
    const better = tex(next).length < plain.length && !(!hasVariable(a) && isPower(b));
    if (better) this.write("מפשטים", w, next);
    return this.go(better ? next : bin("/", a, b), w, depth + 1);
  }

  /** Which of them grows faster. */
  private order(f: Expr, w: Where): Found | null {
    const n = this.size(f, w);
    if (typeof n !== "number" || (n !== 0 && Number.isFinite(n)) || (isSum(f) && n === 0)) return null;
    return this.end("סדרי גודל באינסוף: $\\ln x$ חלש מכל חזקה של $x$, וכל חזקה חלשה מ-$e^x$", { n });
  }

  private lastForm = "";
  private form(f: Expr, w: Where, given?: string) {
    let latex = given;
    if (!latex) {
      const { top, bottom } = split(f);
      const [n, d] = [this.size(top, w), this.size(bottom, w)];
      if (n === 0 && d === 0) latex = "\\frac{0}{0}";
      else if (typeof n === "number" && typeof d === "number" && !Number.isFinite(n) && !Number.isFinite(d)) latex = "\\frac{\\infty}{\\infty}";
    }
    if (!latex || (this.lastForm === latex && !this.used)) return;
    this.lastForm = latex;
    this.notes.aside("בהצבה מתקבל ביטוי לא מוגדר", `\\left[${latex}\\right]`);
  }
}

const minus = (s: number | "none" | null) => (typeof s === "number" ? -s + 0 : s);
const asExpr = (x: Found): Expr => {
  const known = constant(x.n);
  return known.t === "num" && !Number.isInteger(known.v) && x.e ? x.e : known;
};
const squared = (A: Expr): Expr => {
  const f = factorsOf(A);
  return build(f.c * f.c, f.items.map((i) => ({ ...i, power: i.power * 2 })));
};
const flatPower = (e: Expr): Expr => {
  const f = factorsOf(e);
  return build(f.c, f.items);
};
const simplest = (e: Expr): Expr => {
  const f = factorsOf(e);
  return build(f.c, f.items);
};
const tidySum = (e: Expr, v: string): Expr => {
  const p = toPoly(e, v);
  if (p) {
    const terms = p.map((c, k) => scaled(c, k === 0 ? num(1) : k === 1 ? variable(v) : bin("^", variable(v), num(k)))).filter((_, k) => p[k] !== 0);
    return p[p.length - 1] < 0 && terms.length > 1 && p[0] > 0 ? total(terms) : fromPoly(p, v);
  }
  return total(expand(e));
};
const count = (e: Expr): number => (e.t === "bin" && (e.op === "*" || e.op === "/") ? count(e.a) + count(e.b) : 1);
/** One fraction in lowest terms, with factored parts. */
function tidyRational(f: Expr, v: string): Expr {
  const r = toRational(f, v)!;
  if (degree(r[1]) < 1) return fromPoly(r[0].map((c) => c / r[1][0]), v);
  const [n, d] = toRational(cancel(bin("/", fromPoly(r[0], v), fromPoly(r[1], v)), v), v)!;
  if (degree(d) < 1) return fromPoly(n.map((c) => c / d[0]), v);
  const k = fraction(n[n.length - 1])?.[1] ?? 1;
  return bin("/", fromPoly(n.map((c) => c * k), v), scaled(k, factored(d, v)));
}
/** The numerator and the denominator, where e^(−x) counts as a denominator. */
function split(f: Expr): { top: Expr; bottom: Expr } {
  const { c, items } = factorsOf(f);
  const turned = items.map((i) => {
    const g = isExp(i.base);
    const lead = g && termsOf(g).length === 1 ? factorsOf(g).c : 1;
    return g && i.power > 0 && lead < 0 ? { base: bin("^", { t: "const", name: "e" } as Expr, negative(g)), power: -i.power } : i;
  });
  const q = fraction(c, 200) ?? [c, 1];
  return { top: build(q[0], turned.filter((i) => i.power > 0)), bottom: build(q[1], turned.filter((i) => i.power < 0).map((i) => ({ ...i, power: -i.power }))) };
}
/** a·(b/c) on one fraction line. */
function merge(a: Expr, b: Expr): Expr {
  const [x, y] = [split(a), split(b)];
  const times = (p: Expr, q: Expr) => (p.t === "num" && p.v === 1 ? q : q.t === "num" && q.v === 1 ? p : bin("*", p, q));
  const [top, bottom] = [times(x.top, y.top), times(x.bottom, y.bottom)];
  return bottom.t === "num" && bottom.v === 1 ? top : bin("/", top, bottom);
}
/** 2^x over 3^x is (2/3)^x. */
function ratioOfPowers(t: Expr, by: Expr, v: string): Expr {
  const q = factorsOf(bin("/", t, by));
  let [n, shift] = [1, q.c];
  let e = 0;
  for (const i of q.items) {
    const g = isExp(i.base);
    const p = toPoly(g ?? (i.base as Extract<Expr, { t: "bin" }>).b, v)!;
    if (g) e += p[1] * i.power;
    else n *= evaluate((i.base as Extract<Expr, { t: "bin" }>).a, {}) ** (p[1] * i.power);
    shift *= (g ? Math.E : evaluate((i.base as Extract<Expr, { t: "bin" }>).a, {})) ** (p[0] * i.power);
  }
  const items: Item[] = [];
  if (Math.abs(n - 1) > 1e-12) items.push(n < 1 && Number.isInteger(Math.round((1 / n) * 1e9) / 1e9) ? { base: bin("^", num(Math.round(1 / n)), variable(v)), power: -1 } : { base: bin("^", constant(n), variable(v)), power: 1 });
  if (Math.abs(e) > 1e-12) items.push(e < 0 ? { base: bin("^", { t: "const", name: "e" }, scaled(-e, variable(v))), power: -1 } : { base: bin("^", { t: "const", name: "e" }, scaled(e, variable(v))), power: 1 });
  return build(shift, items);
}

export function whereOf({ v, to, side }: LimitInput): Where {
  const n = typeof to === "number" ? (to < 0 ? -Infinity : Infinity) : evaluate(to, {});
  return { v, to: typeof to === "number" ? num(0) : to, n, side: Number.isFinite(n) ? side : null };
}
/** Where a part goes to: a number, ±∞, "none", or null when it isn't known. */
export const sizeOf = (e: Expr, w: Where) => new Solver(false).size(e, w);

/** The limit in steps. `hopital` shows the way with L'Hôpital's rule. */
export function solveLimit(input: LimitInput, hopital = false): Solved & { usedRule: boolean } {
  const { f, v } = input;
  const w = whereOf(input);
  const { n } = w;
  const s = new Solver(hopital);
  let found: Found | null = null;
  try {
    found = s.first(f, w);
  } catch (e) {
    if (e instanceof NoWay) throw e;
  }
  const known = s.size(f, w);
  const tail = s.notes;
  if (!found) {
    if (known === null) throw new NoWay("הגבול לא הוכרע. אפשר לנסות לפשט את הביטוי, או לבדוק בכלי \"חקירת פונקציה\"");
    tail.steps.length = 1;
    tail.tell("אין כאן דרך קצרה שהכלי מכיר. הערך חושב לפי האיבר המוביל בפיתוח של הפונקציה.");
    found = known === "none" ? { n: NaN, none: true } : { n: known };
  }
  if (found.none) return { steps: tail.steps, answer: "הגבול לא קיים", verified: known === "none", usedRule: s.used };
  const sides: (1 | -1)[] = !Number.isFinite(n) ? [1] : w.side ? [w.side] : [1, -1];
  const seen = sides.every((k) => checkLimit((x) => valueAt(f, v, x), n, k, found!.n));
  const agrees = known === null || (typeof known === "number" && (known === found.n || Math.abs(known - found.n) < 1e-7 * (1 + Math.abs(found.n))));
  return { steps: tail.steps, answer: show(found), verified: agrees && (seen || known !== null), usedRule: s.used };
}
