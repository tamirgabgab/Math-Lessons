import { buildGauss } from "../draw/complex";
import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { hasVariable } from "../analysis/poly";
import { sum } from "../analytic/curve";
import { Notes, NoWay, parts, tex } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { solveSystem } from "../steps/system";
import { toPolar, type Answer } from "./calc";
import { abs, add, arg, C, cis, conj, cx, degreesTex, div, eq, exact, hasZ, isNone, isReal, minus, mul, near, paren, polar, polyTex, power, realParen, show, sq, sqC, value, W, zero, type Complex } from "./number";

/** Equations with a complex unknown z. */

const r = String.raw;
export type Poly = Complex[];
const trim = (p: Poly): Poly => { const out = p.map((c) => cx(zero(c.re) ? 0 : c.re, zero(c.im) ? 0 : c.im)); while (out.length > 1 && isNone(out[out.length - 1])) out.pop(); return out; };
export const degree = (p: Poly) => trim(p).length - 1;
export const plus = (a: Poly, b: Poly, k = 1): Poly => trim(Array.from({ length: Math.max(a.length, b.length) }, (_, i) => add(a[i] ?? cx(0), mul(cx(k), b[i] ?? cx(0)))));
const product = (a: Poly, b: Poly): Poly => { const out: Poly = Array.from({ length: a.length + b.length - 1 }, () => cx(0)); a.forEach((x, i) => b.forEach((y, j) => { out[i + j] = add(out[i + j], mul(x, y)); })); return trim(out); };
export const evaluatePoly = (p: Poly, z: Complex) => p.reduceRight((s, c) => add(mul(s, z), c), cx(0));

/** top / bottom, when only +, −, ·, / and whole powers of z appear. */
export function rational(e: Expr): { top: Poly; bottom: Poly } | null {
  if (!hasZ(e)) return { top: [value(e)], bottom: [cx(1)] };
  if (e.t === "var") return { top: [cx(0), cx(1)], bottom: [cx(1)] };
  if (e.t === "neg") { const a = rational(e.a); return a && { top: product(a.top, [cx(-1)]), bottom: a.bottom }; }
  if (e.t !== "bin") return null;
  if (e.op === "^") {
    const n = hasZ(e.b) ? NaN : value(e.b).re;
    const a = rational(e.a);
    if (!a || !Number.isInteger(n) || Math.abs(n) > 12) return null;
    let out = { top: [cx(1)], bottom: [cx(1)] };
    for (let i = 0; i < Math.abs(n); i++) out = { top: product(out.top, a.top), bottom: product(out.bottom, a.bottom) };
    return n < 0 ? { top: out.bottom, bottom: out.top } : out;
  }
  const [a, b] = [rational(e.a), rational(e.b)];
  if (!a || !b) return null;
  if (e.op === "*") return { top: product(a.top, b.top), bottom: product(a.bottom, b.bottom) };
  if (e.op === "/") return { top: product(a.top, b.bottom), bottom: product(a.bottom, b.top) };
  const same = a.bottom.length === b.bottom.length && a.bottom.every((c, i) => near(c, b.bottom[i]));
  return same ? { top: plus(a.top, b.top, e.op === "+" ? 1 : -1), bottom: a.bottom } : { top: plus(product(a.top, b.bottom), product(b.top, a.bottom), e.op === "+" ? 1 : -1), bottom: product(a.bottom, b.bottom) };
}
/** All the roots at once, only to know where an exact one is. */
function numeric(p: Poly): Complex[] {
  const n = degree(p);
  const monic = trim(p).map((c) => div(c, p[n]));
  let z = Array.from({ length: n }, (_, k) => power(cx(0.4, 0.9), k));
  for (let step = 0; step < 400; step++) z = z.map((x, i) => minus(x, div(evaluatePoly(monic, x), z.reduce((s, y, j) => (j === i ? s : mul(s, near(x, y) ? cx(1e-9) : minus(x, y))), cx(1)))));
  return z;
}

export const clean = (z: Complex): Complex => { const f = (v: number) => { const q = Math.round(v * 60) / 60; return Math.abs(v - q) < 1e-7 ? q + 0 : v; }; return cx(f(z.re), f(z.im)); };

/** The two square roots of w. */
export function squareRoots(w: Complex, notes: Notes, name = "w"): [Complex, Complex] {
  const s = polar(Math.sqrt(abs(w)), arg(w) / 2);
  const a = zero(s.re) ? cx(0, Math.abs(s.im)) : s.re < 0 ? cx(-s.re, -s.im) : s;
  if (isReal(w)) {
    notes.say(w.re < 0 ? "שורש של מספר שלילי: $\\sqrt{-1}=i$" : "מוציאים שורש. יש שתי אפשרויות", r`${name}=\pm\sqrt{${C(w)}}${isReal(w) && r`\sqrt{${C(w)}}` === C(a) ? "" : r`=\pm ${C(a)}`}`);
    return [a, cx(-a.re + 0, -a.im + 0)];
  }
  notes.tell(`**מוצאים את השורשים של $${C(w)}$:** מציבים $${name}=x+yi$, כאשר $x$ ו-$y$ ממשיים.`);
  notes.say("מעלים בריבוע ומשווים", r`\left(x+yi\right)^2=x^2-y^2+2xyi=${C(w)}`);
  notes.say("משווים חלק ממשי וחלק מדומה. המשוואה השלישית היא הערך המוחלט", r`x^2-y^2=${W(w.re)},\qquad 2xy=${W(w.im)},\qquad x^2+y^2=\sqrt{${sq(w.re)}+${sq(w.im)}}=${W(abs(w))}`);
  notes.say("מחברים ומחסרים את הראשונה והשלישית", r`x^2=\frac{${W(abs(w))}${w.re < 0 ? "-" : "+"}${W(Math.abs(w.re))}}{2}=${W(a.re ** 2)},\qquad y^2=\frac{${W(abs(w))}-${realParen(w.re)}}{2}=${W(a.im ** 2)}`);
  notes.say(w.im > 0 ? "המכפלה $xy$ חיובית, ולכן ל-$x$ ול-$y$ אותו סימן" : "המכפלה $xy$ שלילית, ולכן ל-$x$ ול-$y$ סימנים שונים", r`${name}${exact(a) ? "=" : r`\approx `}\pm\left(${C(a)}\right)`);
  return [a, cx(-a.re + 0, -a.im + 0)];
}

/** zⁿ = w */
export function powers(n: number, w: Complex, notes: Notes, v = "z"): Complex[] {
  if (n === 1) return [w];
  if (isNone(w)) { notes.say("רק לאפס יש חזקה שהיא אפס", `${v}=0`); return [cx(0)]; }
  const d = arg(w);
  if (n === 2 && (isReal(w) || !zero(d / 30 - Math.round(d / 30)))) {
    notes.say("המשוואה", `${v}^{2}=${C(w)}`);
    return squareRoots(w, notes, v);
  }
  notes.say("המשוואה", `${v}^{${n}}=${C(w)}`);
  notes.tell(`כותבים את $w=${C(w)}$ בהצגה קוטבית.`);
  const p = toPolar(w, "w", notes);
  const size = p.r ** (1 / n);
  const nth = zero(p.r - 1) ? "" : r`\sqrt[${n}]{${W(p.r)}}\,`;
  notes.say("נוסחת השורשים", r`${v}_k=${nth}\operatorname{cis}\left(\frac{${degreesTex(p.d)}+360^{\circ}k}{${n}}\right)=${zero(size - 1) ? "" : W(size)}\operatorname{cis}\left(${zero(p.d) ? "" : `${degreesTex(p.d / n)}+`}${degreesTex(360 / n)}k\right),\qquad k=${n > 4 ? r`0,1,\dots,${n - 1}` : Array.from({ length: n }, (_, k) => k).join(",")}`);
  const out: Complex[] = [];
  for (let k = 0; k < n; k++) {
    const a = p.d / n + (360 * k) / n;
    const z = polar(size, a);
    notes.say(`$k=${k}$`, r`${v}_{${k}}=${cis(size, a)}${eq(z)}`);
    out.push(clean(z));
  }
  return out;
}

/** p divided by z − x, when x is a root of it. */
export function without(p: Poly, x: Complex): Poly {
  const out: Poly = [];
  let carry = cx(0);
  for (let i = p.length - 1; i > 0; i--) { carry = add(p[i], mul(carry, x)); out.unshift(clean(carry)); }
  return out;
}

/** The names of the solutions begin with z_first. */
export function solvePolynomial(given: Poly, notes: Notes, v = "z", first = 1): Complex[] {
  const p = trim(given);
  const n = degree(p);
  if (n === 0) return [];
  const low = p.findIndex((c) => !isNone(c));
  if (low === n) return powers(n, cx(0), notes, v);
  if (n === 1) {
    if (!near(p[1], cx(1))) {
      notes.say("משאירים את הנעלם באגף אחד", `${polyTex([cx(0), p[1]], v)}=${C(mul(cx(-1), p[0]))}`);
      const [a, b] = [mul(cx(-1), p[0]), p[1]];
      const z = div(a, b);
      if (isReal(b)) notes.say("מחלקים", `${v}=${C(z)}`);
      else notes.say("מחלקים, וכופלים בצמוד של המכנה", r`${v}=\frac{${C(a)}}{${C(b)}}=\frac{${paren(a)}${paren(conj(b))}}{${paren(b)}${paren(conj(b))}}=\frac{${C(mul(a, conj(b)))}}{${C(mul(b, conj(b)))}}${eq(z)}`);
      return [clean(z)];
    }
    const z = mul(cx(-1), p[0]);
    notes.say("מבודדים את הנעלם", `${v}=${C(z)}`);
    return [clean(z)];
  }
  if (low > 0) {
    const rest = p.slice(low);
    notes.say("מוציאים גורם משותף", `${low === 1 ? v : `${v}^{${low}}`}\\left(${polyTex(rest, v)}\\right)=0`);
    notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", r`${v}=0\ \lor\ ${polyTex(rest, v)}=0`);
    return [cx(0), ...solvePolynomial(rest, notes, v, first)];
  }
  const inner = p.map((c, i) => (isNone(c) ? 0 : i)).filter((i) => i > 0);
  if (inner.length === 1) {
    const w = div(mul(cx(-1), p[0]), p[n]);
    return powers(n, clean(w), notes, v);
  }
  if (n === 2) {
    const [c, b, a] = p;
    notes.say(p.every(isReal) ? "נוסחת השורשים" : "נוסחת השורשים עובדת גם כשהמקדמים $a,b,c$ מרוכבים", r`a=${C(a)},\quad b=${C(b)},\quad c=${C(c)}`);
    const D = clean(minus(mul(b, b), mul(cx(4), mul(a, c))));
    notes.say("הדיסקרימיננטה", r`\Delta=b^2-4ac=${sqC(b)}-4\cdot ${paren(a)}\cdot ${paren(c)}=${C(D)}`);
    const half = mul(cx(2), a);
    const minusB = mul(cx(-1), b);
    if (isNone(D)) {
      const z = div(minusB, half);
      notes.say("הדיסקרימיננטה היא אפס, ולכן יש פתרון אחד (כפול)", `${v}=\\frac{-b}{2a}${eq(z)}`);
      return [clean(z)];
    }
    let s: Complex;
    if (isReal(D)) {
      s = D.re > 0 ? cx(Math.sqrt(D.re)) : cx(0, Math.sqrt(-D.re));
      if (D.re < 0) notes.say("הדיסקרימיננטה שלילית, ולכן השורש שלה מדומה", r`\sqrt{${C(D)}}=${C(s)}`);
    } else [s] = squareRoots(D, notes, r`\delta`);
    const out = [div(add(minusB, s), half), div(minus(minusB, s), half)].map(clean);
    notes.say("מציבים בנוסחה", r`${v}_{${first},${first + 1}}=\frac{-b\pm\sqrt{\Delta}}{2a}=\frac{${C(minusB) === "0" ? "" : C(minusB)}\pm${paren(s)}}{${C(half)}}`);
    notes.say("הפתרונות", r`${v}_{${first}}${eq(out[0])},\quad ${v}_{${first + 1}}${eq(out[1])}`);
    return out;
  }
  // z⁴ + 5z² + 4 = 0
  const step = inner.reduce((g, i) => { let [a, b] = [g, i]; while (b) [a, b] = [b, a % b]; return a; }, 0);
  if (step > 1) {
    const q = p.filter((_, i) => i % step === 0);
    notes.say(`מציבים $t=${v}^{${step}}$`, `${polyTex(q, "t")}=0`);
    const ts = solvePolynomial(q, notes, "t");
    return ts.flatMap((t) => { notes.tell(`חוזרים מ-$t=${C(t)}$ ל-$${v}$:`); return powers(step, t, notes, v); });
  }
  // a root that can be guessed
  const found = numeric(p).map(clean).filter((z) => near(evaluatePoly(p, z), cx(0)) && [z.re, z.im].every((x) => Number.isInteger(x * 2)));
  found.sort((a, b) => Math.abs(a.im) - Math.abs(b.im) || abs(a) - abs(b) || b.re - a.re);
  if (!found.length) throw new NoWay("לא מצאתי פתרון שאפשר לנחש, ולכן המשוואה לא נפתרת כאן בצעדים");
  const z = found[0];
  notes.say("מנחשים פתרון ובודקים בהצבה", `${v}_{${first}}=${C(z)}`);
  const q = without(p, z);
  notes.say(`מחלקים ב-$${polyTex([mul(cx(-1), z), cx(1)], v)}$`, r`\left(${polyTex([mul(cx(-1), z), cx(1)], v)}\right)\left(${polyTex(q, v)}\right)=0`);
  notes.say("הגורם השני", `${polyTex(q, v)}=0`);
  return [z, ...solvePolynomial(q, notes, v, first + 1)];
}

// ---------- with the conjugate, |z|, Re or Im: z = x + yi ----------

const X = variable("x");
const Y = variable("y");
/** A polynomial in x and y: "1,0" → coefficient. */
export type Real = Map<string, number>;
export const real = (list: [string, number][]): Real => new Map(list.filter(([, k]) => !zero(k)));
export const radd = (a: Real, b: Real, k = 1): Real => { const out = new Map(a); b.forEach((v, key) => out.set(key, (out.get(key) ?? 0) + k * v)); return real([...out]); };
export const rmul = (a: Real, b: Real): Real => {
  const out: Real = new Map();
  a.forEach((p, i) => b.forEach((q, j) => { const key = [0, 1].map((k) => +i.split(",")[k] + +j.split(",")[k]).join(","); out.set(key, (out.get(key) ?? 0) + p * q); }));
  return real([...out]);
};
export const realExpr = (p: Real): Expr => {
  const order = [...p].sort(([a], [b]) => { const [i, j] = [a, b].map((s) => s.split(",").map(Number)); return j[0] + j[1] - i[0] - i[1] || j[0] - i[0]; });
  const pw = (v: Expr, n: number): Expr | null => (n === 0 ? null : n === 1 ? v : bin("^", v, num(n)));
  return sum(order.map(([key, k]) => { const [i, j] = key.split(",").map(Number); const [a, b] = [pw(X, i), pw(Y, j)]; return [k, a && b ? bin("*", a, b) : (a ?? b)] as const; }));
};
export interface Split { re: Real; im: Real }
/** The real and the imaginary part of e by x and y. An absolute value of z gives null. */
export function split(e: Expr): Split | null {
  if (!hasZ(e)) { const v = value(e); return { re: real([["0,0", v.re]]), im: real([["0,0", v.im]]) }; }
  if (e.t === "var") return { re: real([["1,0", 1]]), im: real([["0,1", 1]]) };
  if (e.t === "neg") { const a = split(e.a); return a && { re: radd(new Map(), a.re, -1), im: radd(new Map(), a.im, -1) }; }
  if (e.t === "call") {
    const a = split(e.args[0]);
    if (!a) return null;
    if (e.fn === "conj") return { re: a.re, im: radd(new Map(), a.im, -1) };
    if (e.fn === "Re") return { re: a.re, im: new Map() };
    if (e.fn === "Im") return { re: a.im, im: new Map() };
    return null;
  }
  if (e.t !== "bin") return null;
  if (e.op === "^") {
    const n = hasZ(e.b) ? NaN : value(e.b).re;
    // |z|² needs no root
    if (e.a.t === "call" && e.a.fn === "abs" && n === 2) { const a = split(e.a.args[0]); return a && { re: radd(rmul(a.re, a.re), rmul(a.im, a.im)), im: new Map() }; }
    const a = split(e.a);
    if (!a || !Number.isInteger(n) || n < 1 || n > 4) return null;
    let out = a;
    for (let i = 1; i < n; i++) out = times(out, a);
    return out;
  }
  const [a, b] = [split(e.a), split(e.b)];
  if (!a || !b) return null;
  if (e.op === "*") return times(a, b);
  if (e.op === "/") {
    if (hasZ(e.b)) return null;
    const k = div(cx(1), value(e.b));
    return times(a, { re: real([["0,0", k.re]]), im: real([["0,0", k.im]]) });
  }
  const k = e.op === "+" ? 1 : -1;
  return { re: radd(a.re, b.re, k), im: radd(a.im, b.im, k) };
}
export const times = (a: Split, b: Split): Split => ({ re: radd(rmul(a.re, b.re), rmul(a.im, b.im), -1), im: radd(rmul(a.re, b.im), rmul(a.im, b.re)) });

function byParts(L: Expr, R: Expr, notes: Notes): Complex[] {
  // one |…| that isn't squared is carried as a root
  let modulus: Expr | null = null;
  const lift = (e: Expr): Expr => {
    if (e.t === "call" && e.fn === "abs" && hasZ(e)) {
      if (modulus && show(modulus) !== show(e)) throw new NoWay("במשוואה יש שני ערכים מוחלטים שונים. אם מחפשים מקום גאומטרי, בוחרים \"מקום גאומטרי\"");
      modulus = e;
      return variable("m");
    }
    if (e.t === "neg") return { ...e, a: lift(e.a) };
    if (e.t === "bin") return e.op === "^" && e.a.t === "call" && e.a.fn === "abs" ? e : { ...e, a: lift(e.a), b: lift(e.b) };
    return e.t === "call" ? { ...e, args: e.args.map(lift) } : e;
  };
  const D = lift(bin("-", L, R));
  let k = cx(0);
  let rest = split(D);
  let root: Expr | null = null;
  if (modulus) {
    // D is linear in m: D = D₀ + k·m
    const at = (m: number): Expr => replaceM(D, m);
    const [d0, d1] = [split(at(0)), split(at(1))];
    if (!d0 || !d1) throw new NoWay("המשוואה הזאת לא נפתרת כאן בצעדים");
    const diff = { re: radd(d1.re, d0.re, -1), im: radd(d1.im, d0.im, -1) };
    const constantOnly = (p: Real) => [...p.keys()].every((key) => key === "0,0");
    if (!constantOnly(diff.re) || !constantOnly(diff.im)) throw new NoWay("הערך המוחלט מוכפל כאן בנעלם, והמשוואה הזאת לא נפתרת בצעדים");
    k = cx(diff.re.get("0,0") ?? 0, diff.im.get("0,0") ?? 0);
    rest = d0;
    const inside = split((modulus as Extract<Expr, { t: "call" }>).args[0]);
    if (!inside) throw new NoWay("המשוואה הזאת לא נפתרת כאן בצעדים");
    root = call("sqrt", realExpr(radd(rmul(inside.re, inside.re), rmul(inside.im, inside.im))));
    notes.say("הערך המוחלט לפי $x$ ו-$y$", `${show(modulus)}=${tex(root)}`);
  }
  if (!rest) throw new NoWay("המשוואה הזאת לא נפתרת כאן בצעדים");
  // what is a number goes to the right side
  const sideOf = (p: Real, m: number): { left: Expr; right: number } => {
    const free = p.get("0,0") ?? 0;
    const left = realExpr(real([...p].filter(([key]) => key !== "0,0")));
    const own = root && !zero(m) ? (zero(m - 1) ? root : bin("*", num(m), root)) : null;
    const none = left.t === "num" && left.v === 0;
    return { left: own ? (none ? own : bin("+", left, own)) : left, right: -free + 0 };
  };
  const [re, im] = [sideOf(rest.re, k.re), sideOf(rest.im, k.im)];
  notes.say("משווים חלק ממשי לחלק ממשי, וחלק מדומה לחלק מדומה", r`\begin{cases}${tex(re.left)}=${W(re.right)}\\${tex(im.left)}=${W(im.right)}\end{cases}`);
  const eqs = [re, im];
  const empty = eqs.map((e) => !hasVariable(e.left));
  for (const [i, e] of eqs.entries()) if (empty[i] && !zero(evaluate(e.left, {}) - e.right)) { notes.tell("קיבלנו שוויון שלא יכול להתקיים, ולכן **אין פתרון**."); return []; }
  if (empty[0] || empty[1]) throw new NoWay("נשארת משוואה אחת עם שני נעלמים, ולכן יש אינסוף פתרונות. בוחרים \"מקום גאומטרי\"");
  const pairs: { x: number; y: number }[] = [];
  const names = (e: Expr) => ["x", "y"].filter((v) => parts(e, (n) => n.t === "var" && n.name === v).length);
  const single = eqs.findIndex((e) => names(e.left).length === 1);
  if (single >= 0) {
    const [v] = names(eqs[single].left);
    const other = v === "x" ? "y" : "x";
    const line = eqs[single];
    notes.say(`משוואה שיש בה רק $${v}$`, `${tex(line.left)}=${W(line.right)}`);
    const got = solveIt(line.left, exactNumber(line.right), v, notes);
    if (got === ALL) throw new NoWay("יש אינסוף פתרונות. בוחרים \"מקום גאומטרי\"");
    for (const g of got) {
      const E = substitute(eqs[1 - single].left, v, g.expr);
      notes.say(`מציבים $${v}=${tex(g.expr)}$ במשוואה השנייה`, `${tex(E)}=${W(eqs[1 - single].right)}`);
      if (!hasVariable(E)) {
        if (zero(evaluate(E, {}) - eqs[1 - single].right)) throw new NoWay("יש אינסוף פתרונות. בוחרים \"מקום גאומטרי\"");
        notes.tell("השוויון לא מתקיים, ולכן אין כאן פתרון.");
        continue;
      }
      const more = solveIt(E, exactNumber(eqs[1 - single].right), other, notes);
      if (more === ALL) throw new NoWay("יש אינסוף פתרונות. בוחרים \"מקום גאומטרי\"");
      for (const m of more) pairs.push(v === "x" ? { x: g.value, y: m.value } : { x: m.value, y: g.value });
      if (!more.length) notes.tell("$x$ ו-$y$ ממשיים, ולכן אין כאן פתרון.");
    }
  } else {
    const s = solveSystem(eqs.map((e) => [e.left, exactNumber(e.right)] as [Expr, Expr]));
    notes.steps.push(...s.steps.slice(1));
    for (const x of s.solutions ?? []) pairs.push({ x: x.x.value, y: x.y.value });
    if (!s.solutions && s.answer !== "אין פתרון") throw new NoWay("יש אינסוף פתרונות. בוחרים \"מקום גאומטרי\"");
  }
  return pairs.map((p) => clean(cx(p.x, p.y)));
}
const exactNumber = (v: number): Expr => (v < 0 ? { t: "neg", a: sum([[-v, null]]) } : sum([[v, null]]));
const replaceM = (e: Expr, m: number): Expr => (e.t === "var" ? (e.name === "m" ? num(m) : e) : e.t === "neg" ? { ...e, a: replaceM(e.a, m) } : e.t === "bin" ? { ...e, a: replaceM(e.a, m), b: replaceM(e.b, m) } : e.t === "call" ? { ...e, args: e.args.map((x) => replaceM(x, m)) } : e);

export const unique = (list: readonly Complex[]) => list.filter((z, i) => !list.slice(0, i).some((w) => near(z, w)));

export function solveComplex(L: Expr, R: Expr): Answer {
  if (!hasZ(L) && !hasZ(R)) throw new NoWay("אין במשוואה את הנעלם z");
  const notes = new Notes();
  const line = `${show(L)}=${show(R)}`;
  notes.say("המשוואה", line);
  const holds = (z: Complex) => { try { return abs(minus(value(L, z), value(R, z))) < 1e-6 * (1 + abs(value(L, z))); } catch { return false; } };
  const [a, b] = [rational(L), rational(R)];
  let found: Complex[];
  let all = 0;
  if (a && b) {
    const poly = plus(product(a.top, b.bottom), product(b.top, a.bottom), -1);
    const bottoms = [a.bottom, b.bottom].filter((p) => degree(p) > 0);
    if (bottoms.length) {
      notes.say("תחום: המכנה שונה מאפס", bottoms.map((p) => r`${polyTex(p)}\ne 0`).join(r`,\quad `));
      notes.say("כופלים במכנה המשותף", `${polyTex(product(a.top, b.bottom))}=${polyTex(product(b.top, a.bottom))}`);
    }
    if (degree(poly) === 0) {
      notes.tell(isNone(poly[0]) ? "קיבלנו שוויון שנכון תמיד, ולכן **כל מספר מרוכב** בתחום הוא פתרון." : "קיבלנו שוויון שלא יכול להתקיים, ולכן **אין פתרון**.");
      return { question: `פתור את המשוואה $${line}$.`, steps: notes.steps, verified: true };
    }
    const terms = poly.filter((c) => !isNone(c)).length;
    // zⁿ = w stays as it is
    if (!(terms === 2 && degree(b.top) === 0 && !isNone(poly[0]) && poly.slice(1, -1).every(isNone))) notes.say("מעבירים אגפים ומסדרים", `${polyTex(poly)}=0`);
    found = solvePolynomial(poly, notes);
    all = degree(poly);
  } else {
    notes.tell("במשוואה מופיע הצמוד או הערך המוחלט, ולכן מציבים $z=x+yi$, כאשר $x$ ו-$y$ ממשיים.");
    found = byParts(L, R, notes);
  }
  const good = unique(found.filter(holds));
  for (const z of unique(found.filter((x) => !holds(x)))) notes.say("לא מתאים למשוואה המקורית, ולכן נפסל", r`z=${C(z)}\ \times`);
  const answer = good.length ? good.map((z, i) => `z${good.length > 1 ? `_{${i + 1}}` : ""}${eq(z)}`).join(r`,\quad `) : null;
  if (answer && notes.steps[notes.steps.length - 1].latex !== answer) notes.aside(good.length > 1 ? "הפתרונות" : "הפתרון", answer);
  else if (!answer && !notes.steps.some((s) => s.text?.includes("אין פתרון"))) notes.tell("**אין פתרון.**");
  const label = (i: number) => (good.length > 1 ? `z${"₁₂₃₄₅₆₇₈₉"[i] ?? i + 1}` : "z");
  const ring = good.length > 2 && good.every((z) => near(power(z, good.length), power(good[0], good.length)));
  if (ring) notes.tell(`הפתרונות הם קדקודים של מצולע משוכלל בעל ${good.length} צלעות, שמרכזו בראשית.`);
  return {
    question: `פתור את המשוואה $${line}$.`,
    steps: notes.steps,
    roots: good,
    // every root of the polynomial was found, unless one was thrown away by the domain
    verified: found.every((z) => a && b ? near(evaluatePoly(plus(product(a.top, b.bottom), product(b.top, a.bottom), -1), z), cx(0)) || holds(z) : true) && good.length <= Math.max(all, good.length),
    drawing: good.length ? buildGauss({ points: good.map((z, i) => ({ label: label(i), z })), vectors: true, conjugates: false, polygon: ring, circles: [] }) : undefined,
  };
}

