import { constant, scaled, termsOf, total } from "../analysis/poly";
import { Engine, sameValue as same, tex } from "../both/tidy";
import { bin, call, evaluate, num, type Expr } from "../investigate/expr";
import { readParts, withoutColors, type Range } from "../math/parts";
import { isLong, isSum, splitSquare } from "../steps/common";
import { namesOf } from "../steps/formula";
import { equal, inRadians, lineOf, valueOf } from "./work";

/** Which identity fits a part of an equation, and what the part looks like after it. Pure. Every result is checked with numbers. */

const r = String.raw;

interface Identity {
  title: string;
  /** As it's written in the formula sheet. */
  formula: string;
  /** What comes instead of the part. */
  result: string;
  /** The whole next line, where the new part is in it, and when it holds. */
  line: { latex: string; ranges: Range[]; notes: string[] };
}

interface Rule {
  title: string;
  formula: string;
  /** Beyond the program of 4 units. */
  five?: true;
  apply: (e: Expr) => (Expr | null | undefined | false)[];
}

const sin = (x: Expr) => call("sin", x);
const cos = (x: Expr) => call("cos", x);
const tan = (x: Expr) => call("tan", x);
const add = (a: Expr, b: Expr) => total([a, b]);
const sub = (a: Expr, b: Expr) => total([a, { t: "neg", a: b }]);
const mul = (a: Expr, b: Expr) => bin("*", a, b);
const div = (a: Expr, b: Expr) => bin("/", a, b);
const pow = (a: Expr, n: Expr | number) => bin("^", a, typeof n === "number" ? num(n) : n);
const neat = (e: Expr) => new Engine([e]).tidy(e);
const isNumber = (e: Expr) => namesOf(e).length === 0;

/** c·x as its number and the rest of it. The rest is null when it's only a number. */
function coef(e: Expr): [number, Expr | null] {
  if (isNumber(e)) return [evaluate(e, {}), null];
  if (e.t === "neg") { const [c, x] = coef(e.a); return [-c, x]; }
  if (e.t === "bin" && e.op === "*") {
    const [[a, x], [b, y]] = [coef(e.a), coef(e.b)];
    return [a * b, x && y ? mul(x, y) : x ?? y];
  }
  if (e.t === "bin" && e.op === "/") {
    const [[a, x], [b, y]] = [coef(e.a), coef(e.b)];
    return [a / b, y ? div(x ?? num(1), y) : x];
  }
  return [1, e];
}
/** The factors of a product, without its number. */
const factors = (e: Expr | null): Expr[] => (!e ? [] : e.t === "bin" && e.op === "*" ? [...factors(e.a), ...factors(e.b)] : [e]);
const times = (list: readonly Expr[]): Expr => list.reduce<Expr>((a, b) => mul(a, b), num(1));

/** What a function is applied to, and what a square of one is: x in sin x and in sin²x. */
const inside = (e: Expr | null, fn: string): Expr | null => (e?.t === "call" && e.fn === fn ? e.args[e.args.length - 1] : null);
const squared = (e: Expr | null, fn: string): Expr | null => (e?.t === "bin" && e.op === "^" && e.b.t === "num" && e.b.v === 2 ? inside(e.a, fn) : null);
/** The two terms of a sum, as numbers and what they multiply. */
const two = (e: Expr) => { const t = termsOf(e); return t.length === 2 ? t.map(coef) as [[number, Expr | null], [number, Expr | null]] : null; };
/** Two terms in any order: the first is recognized by `a`, the second by `b`. */
function pair<A, B>(e: Expr, a: (x: Expr | null) => A | null, b: (x: Expr | null) => B | null): { c: number; d: number; a: A; b: B } | null {
  const t = two(e);
  if (!t) return null;
  for (const [x, y] of [t, [t[1], t[0]] as const]) {
    const [p, q] = [a(x[1]), b(y[1])];
    if (p !== null && q !== null) return { c: x[0], d: y[0], a: p, b: q };
  }
  return null;
}
const one = (x: Expr | null) => (x === null ? true : null);
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;

/** √ of something that is a perfect square (or ∛ of a cube) without a root in it: 9x⁴ → 3x². */
function rootOf(e: Expr, n = 2): Expr | null {
  const [c, x] = coef(e);
  const k = Math.round(Math.abs(c) ** (1 / n)) * Math.sign(c);
  if (k ** n !== c || (c < 0 && n % 2 === 0)) return null;
  const parts: Expr[] = [];
  for (const f of factors(x)) {
    if (f.t !== "bin" || f.op !== "^") return null;
    const [m, y] = coef(f.b);
    if (!y && Number.isInteger(m) && m % n === 0) parts.push(pow(f.a, m / n));
    // e^{2x} is (e^x)²
    else if (y && Number.isInteger(m / n)) parts.push(pow(f.a, scaled(m / n, y)));
    else return null;
  }
  return parts.length || Math.abs(k) !== 1 ? scaled(k, times(parts)) : num(k);
}

/** 2x is twice x. For x alone it would be x/2, which nobody asks for. */
function halfOf(x: Expr): Expr | null {
  const half = neat(div(x, num(2)));
  return isNumber(x) || tex(half).includes("\\frac") || termsOf(x).some((t) => coef(t)[0] % 2 !== 0) || coef(termsOf(x)[0])[0] < 0 ? null : half;
}
/** α and β of α + β, when neither is a right angle: that has a shorter identity. */
function anglesOf(x: Expr | null) {
  const s = x && sumOf(x);
  return s && [s.a, s.b].some((y) => isAngle(y) && Number.isInteger(Math.round(1e9 * Math.sin(evaluate(inRadians(y), {}))) / 1e9)) ? null : s;
}
/** The two terms of a sum. With `minus` the second one is subtracted, and b is without its sign. */
function sumOf(x: Expr): { a: Expr; b: Expr; minus: boolean } | null {
  const t = termsOf(x);
  if (t.length !== 2) return null;
  const minus = coef(t[1])[0] < 0;
  return { a: t[0], b: minus ? neat({ t: "neg", a: t[1] }) : t[1], minus };
}

interface Power { base: Expr; exp: Expr }
const powerOf = (e: Expr): Power => (e.t === "bin" && e.op === "^" ? { base: e.a, exp: e.b } : e.t === "call" && e.fn === "exp" ? { base: { t: "const", name: "e" }, exp: e.args[0] } : { base: e, exp: num(1) });
const isPower = (e: Expr) => (e.t === "bin" && e.op === "^") || (e.t === "call" && e.fn === "exp");
/** Two powers in a product or a quotient, and what is left beside them. A number such as the 2 of 2·2^x is a power too. */
function powersIn(e: Expr): { a: Power; b: Power; over: boolean } | null {
  if (e.t !== "bin" || (e.op !== "*" && e.op !== "/")) return null;
  const all = e.op === "*" ? factors(e) : [e.a, e.b];
  if (all.length !== 2 || !all.some(isPower)) return null;
  return { a: powerOf(all[0]), b: powerOf(all[1]), over: e.op === "/" };
}

/** A logarithm of any base, and how to write another one of the same base. */
function logOf(e: Expr | null): { of: Expr; again: (x: Expr) => Expr; base: Expr } | null {
  if (e?.t !== "call" || !["ln", "lg", "log"].includes(e.fn)) return null;
  const of = e.args[e.args.length - 1];
  const base: Expr = e.fn === "ln" || e.args.length === 1 && e.fn === "log" ? { t: "const", name: "e" } : e.fn === "lg" ? num(10) : e.args[0];
  return { of, base, again: (x) => ({ ...e, args: [...e.args.slice(0, -1), x] }) };
}

/** The other sign beside a square root: √a − 2 → √a + 2. */
function conjugate(e: Expr): Expr | null {
  const t = termsOf(e);
  const roots = t.map((x) => factors(x.t === "neg" ? x.a : x).some((f) => f.t === "call" && f.fn === "sqrt"));
  return t.length === 2 && roots.some(Boolean) ? total([t[0], neat({ t: "neg", a: t[1] })]) : null;
}

const RULES: Rule[] = [
  // ---------- trigonometry ----------
  {
    title: "הזהות היסודית", formula: r`\sin^2\alpha+\cos^2\alpha=1`, five: true,
    apply(e) {
      const both = pair(e, (x) => squared(x, "sin"), (x) => squared(x, "cos"));
      if (both && near(both.c, both.d) && same(both.a, both.b)) return [constant(both.c)];
      return (["sin", "cos"] as const).flatMap((fn) => {
        const other = fn === "sin" ? cos : sin;
        const rest = pair(e, one, (x) => squared(x, fn));
        const [c, x] = coef(e);
        const alone = squared(x, fn);
        return [rest && near(rest.c, -rest.d) && scaled(rest.c, pow(other(rest.b), 2)), alone && scaledSum(c, sub(num(1), pow(other(alone), 2)))];
      });
    },
  },
  { title: "סינוס של זווית כפולה", formula: r`\sin2\alpha=2\sin\alpha\cos\alpha`, five: true, apply(e) {
    const x = inside(e, "sin");
    const half = x && halfOf(x);
    const [c, y] = coef(e);
    const f = factors(y);
    const [i, j] = ["sin", "cos"].map((fn) => f.findIndex((z) => inside(z, fn)));
    const twice = i >= 0 && j >= 0 && same(inside(f[i], "sin")!, inside(f[j], "cos")!) && scaled(c / 2, times([...f.filter((_, k) => k !== i && k !== j), sin(neat(mul(num(2), inside(f[i], "sin")!)))]));
    return [half && mul(mul(num(2), sin(half)), cos(half)), twice];
  } },
  { title: "קוסינוס של זווית כפולה", formula: r`\cos2\alpha=\cos^2\alpha-\sin^2\alpha=2\cos^2\alpha-1=1-2\sin^2\alpha`, five: true, apply(e) {
    const x = inside(e, "cos");
    const h = x && halfOf(x);
    const both = pair(e, (y) => squared(y, "cos"), (y) => squared(y, "sin"));
    const single = (["sin", "cos"] as const).map((fn) => {
      const p = pair(e, one, (y) => squared(y, fn));
      return p && near(p.d, -2 * p.c) && scaled(fn === "sin" ? p.c : -p.c, cos(neat(mul(num(2), p.b))));
    });
    return [
      ...(h ? [sub(pow(cos(h), 2), pow(sin(h), 2)), sub(mul(num(2), pow(cos(h), 2)), num(1)), sub(num(1), mul(num(2), pow(sin(h), 2)))] : []),
      both && near(both.c, -both.d) && same(both.a, both.b) && scaled(both.c, cos(neat(mul(num(2), both.a)))),
      ...single,
    ];
  } },
  { title: "הורדת חזקה", formula: r`\sin^2\alpha=\frac{1-\cos2\alpha}{2}\qquad\cos^2\alpha=\frac{1+\cos2\alpha}{2}`, five: true, apply(e) {
    const [c, x] = coef(e);
    return (["sin", "cos"] as const).map((fn) => {
      const a = squared(x, fn);
      if (!a) return null;
      const top = (fn === "sin" ? sub : add)(num(1), cos(neat(mul(num(2), a))));
      return Number.isInteger(c / 2) ? scaledSum(c / 2, top) : div(scaledSum(c, top), num(2));
    });
  } },
  { title: "אחד ועוד או פחות קוסינוס", formula: r`1+\cos2\alpha=2\cos^2\alpha\qquad1-\cos2\alpha=2\sin^2\alpha`, five: true, apply(e) {
    const p = pair(e, one, (x) => inside(x, "cos"));
    if (!p || !near(Math.abs(p.c), Math.abs(p.d)) || isNumber(p.b)) return [];
    return [scaled(2 * p.c, pow((near(p.c, p.d) ? cos : sin)(neat(div(p.b, num(2)))), 2))];
  } },
  { title: "טנגנס של זווית כפולה", formula: r`\tan2\alpha=\frac{2\tan\alpha}{1-\tan^2\alpha}`, five: true, apply(e) {
    const x = inside(e, "tan");
    const h = x && halfOf(x);
    return [h && div(mul(num(2), tan(h)), sub(num(1), pow(tan(h), 2)))];
  } },
  { title: "הגדרת הטנגנס", formula: r`\tan\alpha=\frac{\sin\alpha}{\cos\alpha}`, apply(e) {
    const x = inside(e, "tan");
    if (e.t !== "bin" || e.op !== "/") return [x && div(sin(x), cos(x))];
    const [[a, s], [b, c]] = [coef(e.a), coef(e.b)];
    const [p, q] = [inside(s, "sin"), inside(c, "cos")];
    return [p && q && same(p, q) && scaled(a / b, tan(p))];
  } },
  { title: "טנגנס וקוסינוס", formula: r`1+\tan^2\alpha=\frac{1}{\cos^2\alpha}`, five: true, apply(e) {
    const p = pair(e, one, (x) => squared(x, "tan"));
    const x = e.t === "bin" && e.op === "/" && isNumber(e.a) ? squared(e.b, "cos") : null;
    return [p && near(p.c, p.d) && div(constant(p.c), pow(cos(p.b), 2)), x && scaledSum(evaluate((e as { a: Expr }).a, {}), add(num(1), pow(tan(x), 2)))];
  } },
  { title: "הזזה, זווית משלימה וזווית שלילית", formula: r`\sin\left(\pi-\alpha\right)=\sin\alpha\qquad\cos\left(\tfrac{\pi}{2}-\alpha\right)=\sin\alpha\qquad\sin\left(-\alpha\right)=-\sin\alpha`, apply(e) {
    const x = inside(e, "sin") ?? inside(e, "cos") ?? inside(e, "tan");
    if (!x || isNumber(x)) return [];
    const t = termsOf(x);
    const letters = t.filter((y) => !isAngle(y));
    if (!letters.length || (letters.length === t.length && !letters.every((y) => coef(y)[0] < 0))) return [];
    const u = total(coef(letters[0])[0] < 0 ? letters.map((y) => neat({ t: "neg", a: y })) : letters);
    const all = e.t === "call" && e.fn === "tan" ? [tan(u), div(num(1), tan(u))] : [sin(u), cos(u)];
    const now = inRadians(e);
    return all.flatMap((y): Expr[] => [y, { t: "neg", a: y }]).filter((y) => same(inRadians(y), now)).slice(0, 1);
  } },
  { title: "סינוס של סכום והפרש", formula: r`\sin\left(\alpha\pm\beta\right)=\sin\alpha\cos\beta\pm\cos\alpha\sin\beta`, five: true, apply(e) {
    const x = inside(e, "sin");
    const s = anglesOf(x);
    return [s && (s.minus ? sub : add)(mul(sin(s.a), cos(s.b)), mul(cos(s.a), sin(s.b)))];
  } },
  { title: "קוסינוס של סכום והפרש", formula: r`\cos\left(\alpha\pm\beta\right)=\cos\alpha\cos\beta\mp\sin\alpha\sin\beta`, five: true, apply(e) {
    const x = inside(e, "cos");
    const s = anglesOf(x);
    return [s && (s.minus ? add : sub)(mul(cos(s.a), cos(s.b)), mul(sin(s.a), sin(s.b)))];
  } },
  { title: "טנגנס של סכום והפרש", formula: r`\tan\left(\alpha\pm\beta\right)=\frac{\tan\alpha\pm\tan\beta}{1\mp\tan\alpha\tan\beta}`, five: true, apply(e) {
    const x = inside(e, "tan");
    const s = anglesOf(x);
    const t = s && mul(tan(s.a), tan(s.b));
    return [t && div((s.minus ? sub : add)(tan(s.a), tan(s.b)), (s.minus ? add : sub)(num(1), t))];
  } },
  { title: "סכום והפרש סינוסים", formula: r`\sin\alpha\pm\sin\beta=2\sin\frac{\alpha\pm\beta}{2}\cos\frac{\alpha\mp\beta}{2}`, five: true, apply(e) {
    const p = pair(e, (x) => inside(x, "sin"), (x) => inside(x, "sin"));
    if (!p || !near(Math.abs(p.c), Math.abs(p.d)) || same(p.a, p.b)) return [];
    const [plus, minus] = [neat(div(add(p.a, p.b), num(2))), neat(div(sub(p.a, p.b), num(2)))];
    return [near(p.c, p.d) ? scaled(2 * p.c, mul(sin(plus), cos(minus))) : scaled(2 * p.c, mul(sin(minus), cos(plus)))];
  } },
  { title: "סכום והפרש קוסינוסים", formula: r`\cos\alpha+\cos\beta=2\cos\frac{\alpha+\beta}{2}\cos\frac{\alpha-\beta}{2}\qquad\cos\alpha-\cos\beta=-2\sin\frac{\alpha+\beta}{2}\sin\frac{\alpha-\beta}{2}`, five: true, apply(e) {
    const p = pair(e, (x) => inside(x, "cos"), (x) => inside(x, "cos"));
    if (!p || !near(Math.abs(p.c), Math.abs(p.d)) || same(p.a, p.b)) return [];
    const [plus, minus] = [neat(div(add(p.a, p.b), num(2))), neat(div(sub(p.a, p.b), num(2)))];
    return [near(p.c, p.d) ? scaled(2 * p.c, mul(cos(plus), cos(minus))) : scaled(-2 * p.c, mul(sin(plus), sin(minus)))];
  } },
  // ---------- algebra ----------
  { title: "הפרש ריבועים", formula: r`a^2-b^2=(a-b)(a+b)`, apply(e) {
    const t = termsOf(e);
    if (t.length === 2) {
      const [i, j] = coef(t[0])[0] > 0 ? [0, 1] : [1, 0];
      const [a, b] = [rootOf(t[i]), rootOf(neat({ t: "neg", a: t[j] }))];
      return [a && b && mul(sub(a, b), add(a, b))];
    }
    const [c, x] = coef(e);
    const f = factors(x);
    if (f.length !== 2 || !f.every(isSum)) return [];
    const [p, q] = f.map(termsOf);
    if (p.length !== 2 || q.length !== 2) return [];
    const [a, b] = p;
    return [[a, b], [b, a]].map(([u, v]) => same(mul(f[0], f[1]), sub(pow(u, 2), pow(v, 2))) && scaledSum(c, sub(neat(pow(u, 2)), neat(pow(v, 2)))));
  } },
  { title: "ריבוע של סכום והפרש", formula: r`(a\pm b)^2=a^2\pm2ab+b^2`, apply(e) {
    const [c, x] = coef(e);
    if (x?.t === "bin" && x.op === "^" && x.b.t === "num" && x.b.v === 2) {
      const t = termsOf(x.a);
      return [t.length === 2 && scaledSum(c, total([neat(pow(t[0], 2)), neat(mul(num(2), mul(t[0], t[1]))), neat(pow(t[1], 2))]))];
    }
    const t = termsOf(e);
    if (t.length !== 3) return [];
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
      const [a, b] = [rootOf(t[i]), rootOf(t[j])];
      const back = a && b && [add(a, b), sub(a, b)].find((s) => same(e, pow(s, 2)));
      if (back) return [pow(back, 2)];
    }
    return [];
  } },
  { title: "חזקה שלישית של סכום והפרש", formula: r`(a\pm b)^3=a^3\pm3a^2b+3ab^2\pm b^3`, five: true, apply(e) {
    if (e.t !== "bin" || e.op !== "^" || e.b.t !== "num" || e.b.v !== 3) return [];
    const t = termsOf(e.a);
    return [t.length === 2 && total([pow(t[0], 3), mul(num(3), mul(pow(t[0], 2), t[1])), mul(num(3), mul(t[0], pow(t[1], 2))), pow(t[1], 3)].map(neat))];
  } },
  { title: "סכום והפרש של חזקות שלישיות", formula: r`a^3\pm b^3=(a\pm b)(a^2\mp ab+b^2)`, five: true, apply(e) {
    const t = termsOf(e);
    const [a, b] = t.length === 2 ? t.map((x) => rootOf(x, 3)) : [];
    return [a && b && mul(add(a, b), total([neat(pow(a, 2)), neat({ t: "neg", a: mul(a, b) }), neat(pow(b, 2))]))];
  } },
  { title: "שורש של ריבוע", formula: r`\sqrt{a^2}=\left|a\right|`, apply(e) {
    const x = inside(e, "sqrt");
    const a = x && !isNumber(x) && rootOf(x);
    return [a && call("abs", a)];
  } },
  { title: "כפל בצמוד", formula: r`\frac{1}{\sqrt{a}-\sqrt{b}}=\frac{\sqrt{a}+\sqrt{b}}{a-b}`, apply(e) {
    if (e.t !== "bin" || e.op !== "/") return [];
    const [below, above] = [conjugate(e.b), conjugate(e.a)];
    const squares = (x: Expr) => { const [a, b] = termsOf(x); return neat(sub(neat(pow(a, 2)), neat(pow(b, 2)))); };
    return [below ? div(e.a.t === "num" && e.a.v === 1 ? below : mul(e.a, below), squares(e.b)) : above && div(squares(e.a), mul(e.b, above))];
  } },
  // ---------- powers and roots ----------
  { title: "כפל וחילוק חזקות", formula: r`a^m\cdot a^n=a^{m+n}\qquad\frac{a^m}{a^n}=a^{m-n}`, apply(e) {
    const p = powersIn(e);
    if (p && JSON.stringify(p.a.base) === JSON.stringify(p.b.base)) return [pow(p.a.base, neat((p.over ? sub : add)(p.a.exp, p.b.exp)))];
    if (!isPower(e)) return [];
    const { base, exp } = powerOf(e);
    const s = sumOf(exp);
    return [s && !isNumber(exp) && (s.minus ? div : mul)(pow(base, s.a), value(base, s.b))];
  } },
  { title: "חזקה של חזקה", formula: r`\left(a^m\right)^n=a^{mn}`, apply(e) {
    if (!isPower(e)) return [];
    const { base, exp } = powerOf(e);
    if (isPower(base)) { const b = powerOf(base); return [pow(b.base, neat(mul(b.exp, exp)))]; }
    if (isNumber(exp)) return [];
    const [k, x] = coef(exp);
    const out: Expr[] = [];
    // 2^{3x} = (2^x)³ = 8^x
    if (x && Number.isInteger(k) && k > 1) out.push(pow(pow(base, x), k), ...(base.t === "num" && base.v ** k < 1000 ? [pow(num(base.v ** k), x)] : []));
    // 9^x = 3^{2x}
    if (base.t === "num" && Number.isInteger(base.v)) for (let b = 2; b * b <= base.v; b++) {
      const n = Math.round(Math.log(base.v) / Math.log(b));
      if (b ** n === base.v) { out.push(pow(num(b), neat(mul(num(n), exp)))); break; }
    }
    return out;
  } },
  { title: "חזקה של מכפלה ומנה", formula: r`(ab)^n=a^nb^n\qquad\left(\frac{a}{b}\right)^n=\frac{a^n}{b^n}`, apply(e) {
    const p = powersIn(e);
    if (p && same(p.a.exp, p.b.exp) && !same(p.a.base, p.b.base)) {
      const base = (p.over ? div : mul)(p.a.base, p.b.base);
      return [pow(isNumber(base) ? neat(base) : base, p.a.exp)];
    }
    if (e.t !== "bin" || e.op !== "^" || e.a.t !== "bin" || (e.a.op !== "*" && e.a.op !== "/")) return [];
    return [bin(e.a.op, value(e.a.a, e.b), value(e.a.b, e.b))];
  } },
  { title: "חזקה שלילית", formula: r`a^{-n}=\frac{1}{a^n}`, apply(e) {
    if (e.t === "bin" && e.op === "/" && isNumber(e.a) && isPower(e.b) && powerOf(e.b).base.t !== "call") { const p = powerOf(e.b); return [scaled(evaluate(e.a, {}), pow(p.base, neat({ t: "neg", a: p.exp })))]; }
    if (!isPower(e)) return [];
    const p = powerOf(e);
    return [p.base.t !== "call" && termsOf(p.exp).every((t) => coef(t)[0] < 0) && div(num(1), value(p.base, neat({ t: "neg", a: p.exp })))];
  } },
  { title: "שורש כחזקה", formula: r`\sqrt[n]{a^m}=a^{\frac{m}{n}}`, apply(e) {
    const x = inside(e, "sqrt");
    if (x && !isNumber(x)) { const p = powerOf(x); return [isNumber(p.exp) && !Number.isInteger(evaluate(p.exp, {}) / 2) && pow(p.base, div(p.exp, num(2)))]; }
    if (!isPower(e)) return [];
    const { base, exp } = powerOf(e);
    if (exp.t !== "bin" || exp.op !== "/" || exp.a.t !== "num" || exp.b.t !== "num" || exp.a.v < 1) return [];
    const under = pow(base, exp.a);
    return [exp.b.v === 2 ? call("sqrt", under) : exp.b.v === 3 ? call("cbrt", under) : call("nroot", under, exp.b)];
  } },
  { title: "שורש של מכפלה ומנה", formula: r`\sqrt{ab}=\sqrt{a}\cdot\sqrt{b}\qquad\sqrt{\frac{a}{b}}=\frac{\sqrt{a}}{\sqrt{b}}`, apply(e) {
    const x = inside(e, "sqrt");
    if (x?.t === "num" && Number.isInteger(x.v)) { const [k, m] = splitSquare(x.v); return [k > 1 && m > 1 && mul(num(k), call("sqrt", num(m)))]; }
    if (x?.t === "bin" && (x.op === "*" || x.op === "/")) {
      const root = (y: Expr) => rootOf(y)?.t === "num" ? rootOf(y)! : call("sqrt", y);
      return [bin(x.op, root(x.a), root(x.b))];
    }
    if (e.t !== "bin" || (e.op !== "*" && e.op !== "/")) return [];
    const [a, b] = [inside(e.a, "sqrt"), inside(e.b, "sqrt")];
    return [a && b && call("sqrt", neat(bin(e.op, a, b)))];
  } },
  // ---------- logarithms ----------
  { title: "לוגריתם של מכפלה ומנה", formula: r`\ln(ab)=\ln a+\ln b\qquad\ln\frac{a}{b}=\ln a-\ln b`, apply(e) {
    const l = logOf(e);
    if (l) return [l.of.t === "bin" && (l.of.op === "*" || l.of.op === "/") && (l.of.op === "*" ? add : sub)(l.again(l.of.a), l.again(l.of.b))];
    const p = pair(e, logOf, logOf);
    if (!p || !near(Math.abs(p.c), 1) || !near(Math.abs(p.d), 1) || (p.c < 0 && p.d < 0) || !same(p.a.base, p.b.base)) return [];
    return [p.a.again(neat(near(p.c, p.d) ? mul(p.a.of, p.b.of) : p.c > 0 ? div(p.a.of, p.b.of) : div(p.b.of, p.a.of)))];
  } },
  { title: "לוגריתם של חזקה", formula: r`\ln a^n=n\ln a`, apply(e) {
    const l = logOf(e);
    if (l) {
      const p = l.of.t === "call" && l.of.fn === "sqrt" ? { base: l.of.args[0], exp: div(num(1), num(2)) } : powerOf(l.of);
      return [!(p.exp.t === "num" && p.exp.v === 1) && !same(p.base, l.base) && mul(p.exp, l.again(p.base))];
    }
    const [c, x] = coef(e);
    const f = factors(x);
    const i = f.findIndex((y) => logOf(y));
    if (i < 0 || (f.length === 1 && Math.abs(c) === 1)) return [];
    const own = logOf(f[i])!;
    return [own.again(value(own.of, scaled(c, times(f.filter((_, k) => k !== i)))))];
  } },
  { title: "חזקה ולוגריתם מבטלים זה את זה", formula: r`a^{\log_ab}=b\qquad\log_aa^x=x`, apply(e) {
    const l = logOf(e);
    if (l) { const p = powerOf(l.of); return [same(p.base, l.base) && isPower(l.of) && p.exp]; }
    if (!isPower(e)) return [];
    const { base, exp } = powerOf(e);
    const [c, x] = coef(exp);
    const own = logOf(x);
    return [own && same(own.base, base) && value(own.of, constant(c))];
  } },
  { title: "מעבר בסיס", formula: r`\log_ab=\frac{\ln b}{\ln a}`, five: true, apply(e) {
    return [e.t === "call" && e.fn === "log" && e.args.length === 2 && div(call("ln", e.args[1]), call("ln", e.args[0]))];
  } },
];

/** c(a + b) and not ca + b: a sum stays in its brackets. */
function scaledSum(c: number, e: Expr): Expr {
  if (near(c, -1) && isSum(e)) return total(termsOf(e, -1));
  return near(c, 1) ? e : c < 0 ? { t: "neg", a: scaledSum(-c, e) } : isSum(e) ? bin("*", constant(c), e) : scaled(c, e);
}
/** 3² is 9. */
const value = (a: Expr, n: Expr) => { const p = pow(a, n); const v = isNumber(p) ? evaluate(p, {}) : NaN; return Number.isInteger(v) && Math.abs(v) < 1e4 ? num(v) : p; };

/** π/2 or 90°, without a letter. */
const isAngle = (e: Expr) => isNumber(inRadians(e));

/** The identities that fit a part, in the order of the list. */
export function identitiesFor(latex: string, range: Range, four = false): Identity[] {
  const root = readParts(withoutColors(latex));
  const e = valueOf(root, range);
  if (!e) return [];
  const [c, core] = coef(e);
  const seen = new Set([bare(tex(e))]);
  const out: Identity[] = [];
  for (const rule of RULES) {
    if (four && rule.five) continue;
    let results: ReturnType<Rule["apply"]> = [];
    try {
      // 3cos 2x: the identity is about cos 2x
      results = [...rule.apply(e), ...(core && c !== 1 ? rule.apply(core).map((x) => x && scaledSum(c, x)) : [])];
    } catch {
      // a number or a function that the exact arithmetic doesn't have: this rule doesn't fit
    }
    for (const x of results) {
      if (!x) continue;
      const result = tex(x);
      if (seen.has(bare(result)) || isLong(result) || /NaN|Infinity/.test(result)) continue;
      try {
        if (!equal(x, e)) continue;
        const { latex: line, range: at, note } = lineOf(root, range, e, x);
        seen.add(bare(result));
        out.push({ title: rule.title, formula: rule.formula, result, line: { latex: line, ranges: [at], notes: note ? [note] : [] } });
      } catch {
        // the rest of the equation can't be read, so nothing promises that it stays the same
      }
    }
  }
  return out;
}
const bare = (s: string) => s.replace(/\\left|\\right|\\cdot|\s/g, "");
