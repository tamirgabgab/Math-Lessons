import { circleQuad, curveOf, curveTex, lineTex, same as sameNumber, W, type Curve, type Pt, type Quad } from "../analytic/curve";
import type { Figure } from "../analytic/figure";
import { locusSum } from "../analytic/tasks";
import { constant, scaled, total } from "../analysis/poly";
import { bin, call, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { fraction, Notes, NoWay, tex, type Solved } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { equalRings, fromRing, nothing, plus, ring, stretch, termsOfRing, times, type Ring } from "../steps/ring";
import { solveSystem } from "../steps/system";
import { abs, add, angle, C, cis, cisAngle, conj, cx, D, degreesExact, eqC, exact, isNothing, isReal, lettersIn, mul, over, P, polarOf, polarTex, quotient, readComplex, same, toPolar, valueOf, zero, type Cx } from "./number";

const r = String.raw;
export interface ComplexAnswer extends Solved {
  question: string;
  /** Points of the Gauss plane, joined when they are the roots of one number. */
  points: Cx[];
  polygon: boolean;
  /** A curve that all the solutions are on. */
  figure?: Figure;
}
const Z = variable("z");
const V: Record<"a" | "b" | "x" | "y", Expr> = { a: variable("a"), b: variable("b"), x: variable("x"), y: variable("y") };

/** The expression as it was typed, with the bar and the absolute value. */
export function show(e: Expr): string {
  const cisOf = (x: Expr): Expr | null => { const a = cisAngle(x); return a === null ? null : variable(`\\operatorname{cis}\\left(${D(a)}\\right)`); };
  const go = (x: Expr): Expr => cisOf(x) ?? (x.t === "call" ? (x.fn === "atan" ? variable(`\\overline{${show(x.args[0])}}`) : { ...x, args: x.args.map(go) }) : x.t === "neg" ? { t: "neg", a: go(x.a) } : x.t === "bin" ? { ...x, a: go(x.a), b: go(x.b) } : x);
  return tex(go(e)).replace(/(?<=[\d}]) (?=i(?![a-z]))/g, "").replace(/\\left\((\\left\|[^|]*\\right\|)\\right\)\^/g, "$1^");
}

// ---------- one number ----------

/** The value of an expression, step by step, and its polar form. */
export function calculate(latex: string): ComplexAnswer {
  const e = readComplex(latex);
  const notes = new Notes();
  notes.say("הביטוי", show(e));
  const plainValue = valueOf(e);
  const polar = polarOf(e);
  if (polar && polar.parts > 1) {
    notes.say(polar.divides ? "בחילוק מחלקים את המרחקים ומחסרים את הזוויות (ובכפל מכפילים ומחברים)" : "בכפל מכפילים את המרחקים ומחברים את הזוויות", `${polar.lengths}\\operatorname{cis}\\left(${polar.angles}\\right)=${polarTex(polar.r, polar.deg)}`);
    notes.say("חוזרים להצגה האלגברית", `${polarTex(polar.r, polar.deg)}${eqC(plainValue)}`);
    return { question: `חשב את $\\displaystyle ${show(e)}$.`, steps: notes.steps, answer: C(plainValue), verified: same(cis(polar.r, polar.deg), plainValue), points: [plainValue], polygon: false, note: exact(plainValue) ? undefined : "חלק מהערכים מעוגלים." };
  }
  const z = valueOf(e, null, notes);
  if (![z.re, z.im].every(Number.isFinite)) throw new NoWay("אי אפשר לחשב את הביטוי הזה");
  if (notes.steps.length > 1 || show(e).replace(/\s/g, "") !== C(z)) notes.say("התוצאה", `${show(e)}${eqC(z)}`);
  if (!isNothing(z)) {
    toPolar(z, notes);
    if (!isReal(z)) notes.aside("הצמוד", `\\overline{${C(z)}}=${C(conj(z))}`);
  }
  return { question: `חשב את $\\displaystyle ${show(e)}$, ורשום את התוצאה גם בהצגה קוטבית.`, steps: notes.steps, answer: C(z), verified: same(z, plainValue), points: [z], polygon: false, note: exact(z) && degreesExact(angle(z)) ? undefined : "חלק מהערכים מעוגלים." };
}

// ---------- the roots of a number ----------

/** zⁿ = w. The line of the equation itself is already written. */
function rootsOf(w: Cx, n: number, notes: Notes, name = "z"): Cx[] {
  if (isNothing(w)) { notes.say("חזקה שווה לאפס רק כשהבסיס אפס", `${name}=0`); return [cx(0)]; }
  const { r: size, deg } = toPolar(w, notes);
  const s = size ** (1 / n);
  const e = zero((s * 1e4 - Math.round(s * 1e4)) / 1e4) || /sqrt|frac/.test(W(s));
  notes.say(`הנוסחה לשורשים: מוציאים שורש מהמרחק, ומחלקים את הזווית. $k=${n < 5 ? Array.from({ length: n }, (_, k) => k).join(",") : `0,1,\\ldots,${n - 1}`}$`, `${name}_{k}=\\sqrt${n === 2 ? "" : `[${n}]`}{${W(size)}}\\operatorname{cis}\\left(\\frac{${D(deg)}+360^{\\circ}k}{${n}}\\right)${e ? "=" : r`\approx `}${Math.abs(s - 1) < 1e-12 ? "" : W(s)}\\operatorname{cis}\\left(${D(deg / n)}+${D(360 / n)}k\\right)`);
  return Array.from({ length: n }, (_, k) => {
    const at = deg / n + (360 * k) / n;
    const z = cis(s, at);
    const c = cx(zero(z.re) ? 0 : z.re, zero(z.im) ? 0 : z.im);
    notes.aside(`$k=${k}$`, `${name}_{${k}}${e ? "=" : r`\approx `}${polarTex(s, at)}${eqC(c)}`);
    return c;
  });
}
export function complexRoots(latex: string, n: number): ComplexAnswer {
  if (!Number.isInteger(n) || n < 2 || n > 12) throw new NoWay("הסדר של השורש צריך להיות מספר שלם בין 2 ל-12");
  const e = readComplex(latex);
  const notes = new Notes();
  const w = valueOf(e, null, notes);
  notes.say("המשוואה", `z^{${n}}=${C(w)}`);
  const zs = rootsOf(w, n, notes);
  if (n > 2 && zs.length > 1) notes.tell(`השורשים הם קודקודים של **${n === 3 ? "משולש שווה־צלעות" : n === 4 ? "ריבוע" : `מצולע משוכלל בעל ${n} צלעות`}** שמרכזו בראשית, והסכום שלהם אפס.`);
  return { question: `פתור את המשוואה $z^{${n}}=${show(e)}$.`, steps: notes.steps, answer: zs.map(C).join(",\\ "), verified: zs.every((z) => same(valueOf({ t: "bin", op: "^", a: Z, b: num(n) }, z), w)), points: zs, polygon: true, note: zs.every(exact) ? undefined : "חלק מהשורשים מעוגלים. ההצגה הקוטבית מדויקת." };
}

// ---------- equations ----------

/** A polynomial in z, z̄ and |z| whose coefficients are complex: a real part and an imaginary part. */
interface Form { re: Ring; im: Ring }
const R3 = ring(3);
const NONE: Ring = new Map();
const formOf = (c: Cx): Form => ({ re: zero(c.re) ? NONE : R3.constant(c.re), im: zero(c.im) ? NONE : R3.constant(c.im) });
const addF = (a: Form, b: Form, k = 1): Form => ({ re: plus(a.re, b.re, k), im: plus(a.im, b.im, k) });
const mulF = (a: Form, b: Form): Form => ({ re: plus(times(a.re, b.re), times(a.im, b.im), -1), im: plus(times(a.re, b.im), times(a.im, b.re)) });
const swap = (p: Ring): Ring => new Map([...p].map(([k, c]) => { const [i, j, m] = k.split(","); return [`${j},${i},${m}`, c]; }));
const conjF = (a: Form): Form => ({ re: swap(a.re), im: stretch(swap(a.im), -1) });
const isEmpty = (a: Form) => nothing(a.re) && nothing(a.im);
const list = (a: Form) => { const keys = new Set([...a.re.keys(), ...a.im.keys()]); return [...keys].map((k) => ({ powers: k.split(",").map(Number), c: cx(a.re.get(k) ?? 0, a.im.get(k) ?? 0) })); };
const constantIn = (a: Form): Cx | null => (list(a).every((t) => t.powers.every((p) => !p)) ? cx(a.re.get("0,0,0") ?? 0, a.im.get("0,0,0") ?? 0) : null);

function toForm(e: Expr): { n: Form; d: Form } {
  const one = formOf(cx(1));
  if (!lettersIn(e).size) return { n: formOf(valueOf(e)), d: one };
  switch (e.t) {
    case "var": return { n: { re: R3.letter(0), im: NONE }, d: one };
    case "neg": { const x = toForm(e.a); return { n: mulF(x.n, formOf(cx(-1))), d: x.d }; }
    case "call": {
      const x = toForm(e.args[0]);
      if (e.fn === "atan") return { n: conjF(x.n), d: conjF(x.d) };
      if (e.fn === "abs" && isEmpty(addF(x.n, { re: R3.letter(0), im: NONE }, -1)) || (e.fn === "abs" && isEmpty(addF(x.n, { re: R3.letter(1), im: NONE }, -1)))) return { n: { re: R3.letter(2), im: NONE }, d: one };
      throw new NoWay(e.fn === "abs" ? "ערך מוחלט של ביטוי עם z מופיע כאן בצורה שהכלי לא פותר. הוא פותר משוואות כמו |z-2i|=3, |z-1|=|z+i| ו-|z-3|+|z+3|=10" : "הפונקציה הזאת לא מתאימה למשוואה במרוכבים");
    }
    case "bin": {
      if (e.op === "^") {
        const k = lettersIn(e.b).size ? NaN : valueOf(e.b).re;
        if (!Number.isInteger(k) || k < 0 || k > 12) throw new NoWay("הנעלם יכול להופיע רק בחזקה שלמה, מ-1 עד 12");
        // |w|² = w·w̄
        if (e.a.t === "call" && e.a.fn === "abs" && k === 2) { const x = toForm(e.a.args[0]); return { n: mulF(x.n, conjF(x.n)), d: mulF(x.d, conjF(x.d)) }; }
        const x = toForm(e.a);
        let [n, d] = [one, one];
        for (let i = 0; i < k; i++) [n, d] = [mulF(n, x.n), mulF(d, x.d)];
        return { n, d };
      }
      const [x, y] = [toForm(e.a), toForm(e.b)];
      if (e.op === "*") return { n: mulF(x.n, y.n), d: mulF(x.d, y.d) };
      if (e.op === "/") {
        const c = constantIn(y.n);
        if (c && constantIn(y.d)) return { n: mulF(x.n, formOf(over(constantIn(y.d)!, c))), d: x.d };
        return { n: mulF(x.n, y.d), d: mulF(x.d, y.n) };
      }
      const k = e.op === "+" ? 1 : -1;
      return isEmpty(addF(x.d, y.d, -1)) ? { n: addF(x.n, y.n, k), d: x.d } : { n: addF(mulF(x.n, y.d), mulF(y.n, x.d), k), d: mulF(x.d, y.d) };
    }
  }
  throw new NoWay("לא הצלחתי לקרוא את המשוואה");
}

/** Σ cₖ zᵏ, as it's written: (1+i)z² − 3z + 2i. */
function polyTex(p: readonly Cx[], v = "z"): string {
  return p.map((c, k) => ({ c, k })).filter(({ c }) => !isNothing(c)).reverse().map(({ c, k }) => {
    const power = k === 0 ? "" : k === 1 ? v : `${v}^{${k}}`;
    if (!k) return C(c);
    if (same(c, cx(1))) return power;
    if (same(c, cx(-1))) return `-${power}`;
    return zero(c.re) || isReal(c) ? `${C(c)}${power}` : `\\left(${C(c)}\\right)${power}`;
  }).reduce((s, t) => (s ? (t.startsWith("-") ? s + t : `${s}+${t}`) : t), "") || "0";
}

/** Two complex numbers whose square is w. */
function squareRoots(w: Cx, notes: Notes, name = "\\Delta"): Cx {
  if (isReal(w)) {
    const s = w.re < 0 ? cx(0, Math.sqrt(-w.re)) : cx(Math.sqrt(w.re));
    if (w.re < 0) notes.say("שורש של מספר שלילי: $\\sqrt{-1}=i$", `\\sqrt{${W(w.re)}}=${C(s)}`);
    return s;
  }
  const size = abs(w);
  notes.say(`מחפשים מספר שהריבוע שלו הוא $${name}$: $(u+vi)^2=u^2-v^2+2uvi$. משווים חלק ממשי, חלק מדומה וגם ערך מוחלט`, `\\begin{cases} u^{2}-v^{2}=${W(w.re)} \\\\ 2uv=${W(w.im)} \\\\ u^{2}+v^{2}=${W(size)} \\end{cases}`);
  const u = Math.sqrt((size + w.re) / 2);
  const s = cx(u, w.im / (2 * u));
  notes.say("מחברים את הראשונה והשלישית", `2u^{2}=${W(size + w.re)}\\ \\Rightarrow\\ u=\\pm ${W(u)},\\quad v=\\frac{${W(w.im)}}{2u}=\\pm ${W(s.im)}`.replace(/\\pm -/g, "\\mp "));
  notes.say("השורשים", `\\sqrt{${name}}=\\pm\\left(${C(s)}\\right)`);
  return s;
}
function quadratic(p: readonly Cx[], notes: Notes, v = "z"): Cx[] {
  const [c, b, a] = p;
  const d = add(mul(b, b), mul(cx(4), mul(a, c)), -1);
  notes.say("הדיסקרימיננטה", `\\Delta=${P(b)}^{2}-4\\cdot ${P(a)}\\cdot ${P(c)}=${C(d)}`);
  if (isNothing(d)) {
    const z = over(mul(b, cx(-1)), mul(cx(2), a));
    notes.say("הדיסקרימיננטה היא אפס, ולכן יש פתרון אחד", `${v}=\\frac{${C(mul(b, cx(-1)))}}{${C(mul(cx(2), a))}}${eqC(z)}`);
    return [z];
  }
  const s = squareRoots(d, notes);
  const [m, two] = [mul(b, cx(-1)), mul(cx(2), a)];
  const zs = [add(m, s), add(m, s, -1)].map((t) => over(t, two));
  const sum = P(s).startsWith("\\left") ? P(s) : C(s);
  notes.say("נוסחת השורשים", `${v}_{1,2}=\\frac{${isNothing(m) ? "" : C(m)}\\pm ${sum}}{${C(two)}}`);
  if (isReal(two)) notes.say("הפתרונות", zs.map((z, i) => `${v}_{${i + 1}}${eqC(z)}`).join(",\\quad "));
  else zs.forEach((z, i) => notes.say(`מחלקים ב-$${C(two)}$`, `${v}_{${i + 1}}=\\frac{${C(i ? add(m, s, -1) : add(m, s))}}{${C(two)}}${eqC(z)}`));
  return zs;
}

/** p(z) = 0, where only z appears. */
function polynomial(p0: readonly Cx[], notes: Notes, v = "z"): Cx[] {
  const p = [...p0];
  while (p.length > 1 && isNothing(p[p.length - 1])) p.pop();
  const n = p.length - 1;
  const low = p.findIndex((c) => !isNothing(c));
  if (low > 0) {
    const rest = p.slice(low);
    if (rest.length === 1) { notes.say("חזקה שווה לאפס רק כשהבסיס אפס", `${v}=0`); return [cx(0)]; }
    notes.say("מוציאים גורם משותף", `${v}${low > 1 ? `^{${low}}` : ""}\\left(${polyTex(rest, v)}\\right)=0`);
    notes.say("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", `${v}=0\\ \\lor\\ ${polyTex(rest, v)}=0`);
    return [cx(0), ...polynomial(rest, notes, v)];
  }
  if (n === 1) {
    const right = mul(p[0], cx(-1));
    notes.say("מבודדים את הנעלם", `${polyTex([cx(0), p[1]], v)}=${C(right)}`);
    if (same(p[1], cx(1))) return [right];
    const z = quotient(right, p[1], isReal(p[1]) ? null : notes);
    notes.say(`מחלקים ב-$${C(p[1])}$`, `${v}=${C(z)}`);
    return [z];
  }
  if (p.slice(1, n).every(isNothing)) {
    const w = over(mul(p[0], cx(-1)), p[n]);
    notes.say("מבודדים את החזקה", `${v}^{${n}}=${C(w)}`);
    if (n === 2) {
      const s = squareRoots(w, notes, C(w));
      notes.say("הפתרונות", `${v}=\\pm ${P(s)}`);
      return [s, mul(s, cx(-1))];
    }
    return rootsOf(w, n, notes, v);
  }
  if (n === 2) return quadratic(p, notes, v);
  if (n % 2 === 0 && p.every((c, i) => isNothing(c) || i % (n / 2) === 0)) {
    const k = n / 2;
    const t = v === "t" ? "u" : "t";
    notes.say(`מציבים $${t}=${v}^{${k}}$`, `${polyTex([p[0], p[k], p[n]], t)}=0`);
    return quadratic([p[0], p[k], p[n]], notes, t).flatMap((w) => {
      notes.say(`חוזרים ל-$${v}$`, `${v}^{${k}}=${C(w)}`);
      if (k === 2) { const s = squareRoots(w, notes, C(w)); notes.say("הפתרונות", `${v}=\\pm ${P(s)}`); return [s, mul(s, cx(-1))]; }
      return rootsOf(w, k, notes, v);
    });
  }
  // a whole number (or a multiple of i) that solves it
  const at = (z: Cx) => p.reduceRight((s, c) => add(mul(s, z), c), cx(0));
  const guesses = Array.from({ length: 12 }, (_, i) => i + 1).flatMap((k) => [cx(k), cx(-k), cx(0, k), cx(0, -k)]);
  const root = guesses.find((z) => abs(at(z)) < 1e-8);
  if (root) {
    // Horner
    const q: Cx[] = [];
    let carry = cx(0);
    for (let i = n; i > 0; i--) { carry = add(mul(carry, root), p[i]); q[i - 1] = carry; }
    const f = polyTex([mul(root, cx(-1)), cx(1)], v);
    notes.say(`מנחשים שורש: $${v}=${C(root)}$ מאפס את הפולינום, ולכן הוא מתחלק ב-$${f}$`, `\\left(${f}\\right)\\left(${polyTex(q, v)}\\right)=0`);
    notes.say("הגורם השני", `${polyTex(q, v)}=0`);
    return [root, ...polynomial(q, notes, v)];
  }
  throw new NoWay("הכלי פותר משוואה ממעלה ראשונה ושנייה, z^n=w, משוואה עם הצבה, ומשוואה שיש לה שורש שלם קטן. זו לא אחת מהן");
}

/** Re and Im after z = x + yi, as polynomials in the two letters. The third letter is |z|. */
function realParts(f: Form): [Ring, Ring] {
  const [x, y] = [R3.letter(0), R3.letter(1)];
  let sum: Form = { re: NONE, im: NONE };
  for (const t of list(f)) {
    let p = formOf(t.c);
    for (let i = 0; i < t.powers[0]; i++) p = mulF(p, { re: x, im: y });
    for (let i = 0; i < t.powers[1]; i++) p = mulF(p, { re: x, im: stretch(y, -1) });
    const norm = plus(R3.letter(0, 2), R3.letter(1, 2));
    for (let i = 0; i < Math.floor(t.powers[2] / 2); i++) p = mulF(p, { re: norm, im: NONE });
    if (t.powers[2] % 2) p = mulF(p, { re: R3.letter(2), im: NONE });
    sum = addF(sum, p);
  }
  return [sum.re, sum.im];
}
const bar = (e: Expr): boolean => (e.t === "call" ? e.fn === "atan" || e.args.some(bar) : e.t === "neg" ? bar(e.a) : e.t === "bin" && (bar(e.a) || bar(e.b)));
const square = (e: Expr) => bin("^", e, num(2));

const unique = (zs: readonly Cx[]) => zs.reduce<Cx[]>((s, z) => (s.some((w) => same(w, z)) ? s : [...s, z]), []);

export function solveComplex(latex: string): ComplexAnswer {
  const sides = latex.split("=");
  if (sides.length !== 2 || sides.some((s) => !s.trim())) throw new NoWay("צריך משוואה אחת עם סימן שוויון, למשל z^2+4=0");
  const [L, R] = sides.map(readComplex);
  const letters = [...new Set([...lettersIn(L), ...lettersIn(R)])];
  if (letters.some((v) => v !== "z")) throw new NoWay(`הנעלם צריך להיות z, ויש כאן גם ${letters.filter((v) => v !== "z").join(", ")}`);
  if (!letters.length) throw new NoWay("אין כאן נעלם z");
  const notes = new Notes();
  const eq = `${show(L)}=${show(R)}`;
  notes.say("המשוואה", eq);
  const holds = (z: Cx) => { try { return same(valueOf(L, z), valueOf(R, z)); } catch { return false; } };

  const places = distances(L, R, notes, holds);
  if (places) return { ...places, question: `מצא את המקום הגאומטרי של המספרים $z$ שמקיימים $${eq}$.` };

  const question = `פתור את המשוואה $\\displaystyle ${eq}$.`;
  const [l, x] = [toForm(L), toForm(R)];
  const F = addF(mulF(l.n, x.d), mulF(x.n, l.d), -1);
  if (isEmpty(F)) { notes.tell("המשוואה נכונה **לכל** $z$."); return { question, steps: notes.steps, answer: r`z\in\mathbb{C}`, verified: holds(cx(0.3, 1.7)), points: [], polygon: false }; }
  const under = !constantIn(l.d) || !constantIn(x.d);
  const only = list(F).every((t) => !t.powers[1] && !t.powers[2]);

  if (only) {
    const p: Cx[] = [];
    for (const t of list(F)) p[t.powers[0]] = t.c;
    const poly = Array.from({ length: p.length }, (_, i) => p[i] ?? cx(0));
    // whole coefficients, without a common number
    const parts = poly.flatMap((c) => [c.re, c.im]).filter((v) => !zero(v)).map((v) => fraction(v, 60));
    const g = (a: number, b: number): number => (b ? g(b, a % b) : Math.abs(a));
    if (parts.every((f): f is [number, number] => !!f)) {
      const up = parts.reduce((s, f) => (s * f[1]) / g(s, f[1]), 1);
      const down = parts.reduce((s, f) => g(s, (f[0] * up) / f[1]), 0) || 1;
      const lead = poly[poly.length - 1];
      const k = ((isReal(lead) && lead.re < 0 ? -1 : 1) * up) / down;
      poly.forEach((c, i) => (poly[i] = cx(c.re * k + 0, c.im * k + 0)));
    }
    const pure = poly.slice(1, -1).every(isNothing) || poly.length === 2;
    if (under) notes.say("כופלים במכנה ומסדרים", `${polyTex(poly)}=0`);
    else if (!pure) notes.say("מעבירים הכול לאגף אחד", `${polyTex(poly)}=0`);
    const zs = unique(polynomial(poly, notes));
    const good = zs.filter(holds);
    const bad = zs.filter((z) => !good.includes(z));
    if (under) bad.forEach((z) => notes.tell(`$z=${C(z)}$ מאפס מכנה, ולכן הוא **נפסל**.`));
    if (good.length > 2 && zs.length === good.length) notes.aside("כל הפתרונות", good.map((z, i) => `z_{${i + 1}}${eqC(z)}`).join(",\\quad "));
    if (!good.length) notes.tell("**למשוואה אין פתרון.**");
    return { question, steps: notes.steps, answer: good.map((z) => `z${eqC(z)}`).join(",\\ ") || "אין פתרון", verified: under || !bad.length, points: good, polygon: poly.length > 3 && poly.slice(1, -1).every(isNothing), note: good.every(exact) ? undefined : "חלק מהפתרונות מעוגלים." };
  }

  // z̄ or |z|: the real part and the imaginary part, each on its own
  if (under) notes.say("כופלים במכנה", "\\text{המכנה שונה מאפס}");
  const has = (i: number) => list(F).some((t) => t.powers[i]);
  notes.say(`מציבים $z=a+bi$${bar(L) || bar(R) ? r`, ולכן $\overline{z}=a-bi$` : ""}${has(2) ? r`, $|z|=\sqrt{a^2+b^2}$` : ""}`, `z=a+bi`);
  const split = (f: Form) => realParts(f).map((q) => fromRing(q, [V.a, V.b, call("sqrt", bin("+", square(V.a), square(V.b)))]));
  const [A, B] = [mulF(l.n, x.d), mulF(x.n, l.d)].map(split);
  const [re, im] = realParts(F);
  const pairs = ([[A[0], B[0], re], [A[1], B[1], im]] as [Expr, Expr, Ring][]);
  const lines = pairs.map(([p, q]) => `${tex(p)}=${tex(q)}`);
  if (nothing(re) || nothing(im) || proportional(re, im)) {
    const F2 = nothing(re) ? im : re;
    const own = nothing(re) ? lines[1] : lines[0];
    notes.say(nothing(re) || nothing(im) ? `החלק ה${nothing(re) ? "ממשי" : "מדומה"} שווה בשני האגפים, ולכן נשארת משוואה אחת עם שני נעלמים` : "החלק הממשי והחלק המדומה נותנים אותה משוואה", own.replace(/(?<![a-z\\])a(?![a-z])/g, "x").replace(/(?<![a-z\\])b(?![a-z])/g, "y"));
    if (termsOfRing(F2).some((t) => t.powers[2] || t.powers[0] + t.powers[1] > 2 || t.powers[0] * t.powers[1])) throw new NoWay("יש אינסוף פתרונות, והם לא על ישר, מעגל, פרבולה או אליפסה");
    const k = (key: string) => F2.get(key) ?? 0;
    return { ...locus(curveOf([k("2,0,0"), k("0,2,0"), k("1,0,0"), k("0,1,0"), k("0,0,0")]), notes, holds), question: `מצא את המקום הגאומטרי של המספרים $z$ שמקיימים $${eq}$.` };
  }
  notes.say("שני מספרים מרוכבים שווים כשהחלקים הממשיים שווים וגם החלקים המדומים שווים", `\\begin{cases} ${lines.join(" \\\\ ")} \\end{cases}`);
  const zs = real(pairs, notes);
  const good = unique(zs).filter(holds);
  if (unique(zs).length > good.length) unique(zs).filter((z) => !good.includes(z)).forEach((z) => notes.tell(`$z=${C(z)}$ לא מקיים את המשוואה המקורית, ולכן הוא **נפסל**.`));
  if (good.length) notes.aside(good.length > 1 ? "הפתרונות" : "הפתרון", good.map((z, i) => `z${good.length > 1 ? `_{${i + 1}}` : ""}${eqC(z)}`).join(",\\quad "));
  else notes.tell("**למשוואה אין פתרון.**");
  return { question, steps: notes.steps, answer: good.map((z) => `z${eqC(z)}`).join(",\\ ") || "אין פתרון", verified: good.length > 0 || !zs.length || has(2) || under, points: good, polygon: false, note: good.every(exact) ? undefined : "חלק מהפתרונות מעוגלים." };
}
function proportional(p: Ring, q: Ring) {
  const [key, c] = [...p][0];
  const k = (q.get(key) ?? 0) / c;
  return k !== 0 && equalRings(stretch(p, k), q);
}

/** Two equations with the real unknowns a and b. */
function real(pairs: readonly [Expr, Expr, Ring][], notes: Notes): Cx[] {
  const names = pairs.map(([, , f]) => new Set(termsOfRing(f).flatMap((t) => [...(t.powers[0] || t.powers[2] ? ["a"] : []), ...(t.powers[1] || t.powers[2] ? ["b"] : [])])));
  const single = names.findIndex((s) => s.size === 1);
  if (names.some((s) => !s.size)) return [];
  if (single >= 0) {
    const v = [...names[single]][0] as "a" | "b";
    const other = v === "a" ? "b" : "a";
    const [L, R] = pairs[single];
    notes.say(`במשוואה ה${single ? "שנייה" : "ראשונה"} יש רק נעלם אחד`, `${tex(L)}=${tex(R)}`);
    const first = solveIt(L, R, v, notes);
    if (first === ALL) return [];
    const put = pairs[1 - single];
    return first.flatMap((x) => {
      const [p, q] = [put[0], put[1]].map((e) => substitute(e, v, x.expr));
      if (names[1 - single].size === 1 && names[1 - single].has(v)) {
        const ok = sameNumber(evaluate(p, {}), evaluate(q, {}));
        if (!ok) notes.tell(`$${v}=${tex(x.expr)}$ לא מקיים את המשוואה האחרת.`);
        if (ok) throw new NoWay(`$${other}$ יכול להיות כל מספר, ולכן יש אינסוף פתרונות`.replace(/\$/g, ""));
        return [];
      }
      notes.say(`מציבים $${v}=${tex(x.expr)}$ במשוואה האחרת`, `${tex(p)}=${tex(q)}`);
      const second = solveIt(p, q, other, notes);
      if (second === ALL) throw new NoWay(`${other} יכול להיות כל מספר, ולכן יש אינסוף פתרונות`);
      if (!second.length) notes.tell("אין למשוואה הזאת פתרון ממשי.");
      return second.filter((y) => sameNumber(evaluate(p, { [other]: y.value }), evaluate(q, { [other]: y.value }))).map((y) => (v === "a" ? cx(x.value, y.value) : cx(y.value, x.value)));
    });
  }
  // the numbers on the right, without a common factor
  const s = solveSystem(pairs.map(([p, q]) => [p, q]));
  notes.steps.push(...s.steps.slice(1));
  return (s.solutions ?? []).map((x) => cx(x.a.value, x.b.value));
}

// ---------- a set of points ----------

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const pt = (z: Cx): Pt => ({ x: z.re, y: z.im });
const onCurve = (c: Curve): Pt[] => {
  if (c.kind === "line") { const [, , a, b, e] = c.q; return [-3, -0.7, 1.4, 4].map((t) => (zero(b) ? { x: -e / a, y: t } : { x: t, y: (-e - a * t) / b })); }
  if (c.kind === "circle") return [0.3, 1.7, 2.9, 5].map((t) => ({ x: c.c.x + c.r * Math.cos(t), y: c.c.y + c.r * Math.sin(t) }));
  if (c.kind === "ellipse") return [0.3, 1.7, 2.9, 5].map((t) => ({ x: c.c.x + c.a * Math.cos(t), y: c.c.y + c.b * Math.sin(t) }));
  if (c.kind === "parabola") return [-2, 0.5, 3].map((t) => { const v = c.a * t * t + c.b * t + c.c; return c.upright ? { x: t, y: v } : { x: v, y: t }; });
  return [];
};
function locus(c: Curve, notes: Notes, holds: (z: Cx) => boolean, marks: Figure["points"] = [], dashed?: { a: Pt; b: Pt }): Omit<ComplexAnswer, "question"> {
  if (c.kind === "circle") {
    notes.say("משלימים לריבוע", curveTex(c));
    notes.tell(`**המקום הגאומטרי** הוא מעגל שמרכזו $${C(cx(c.c.x, c.c.y))}$ ורדיוסו $${W(c.r)}$.`);
  } else {
    notes.say("מסדרים", c.kind === "line" ? lineTex(c.q) : curveTex(c));
    notes.tell(`**המקום הגאומטרי** הוא ${c.kind === "line" ? (zero(c.q[2]) ? "ישר אופקי" : zero(c.q[3]) ? "ישר אנכי" : "ישר") : c.kind === "ellipse" ? "אליפסה" : "פרבולה"}: $${curveTex(c)}$.`);
  }
  const points = c.kind === "circle" && !marks.length ? [{ p: c.c, name: "M" }] : marks;
  return { steps: notes.steps, answer: curveTex(c), verified: onCurve(c).every((p) => holds(cx(p.x, p.y))), points: [], polygon: false, figure: { curves: [{ curve: c }], points, segments: dashed ? [{ ...dashed, dashed: true }] : [] } };
}

/** c·|αz + β| on each side: distances from fixed points. */
function distances(L: Expr, R: Expr, notes: Notes, holds: (z: Cx) => boolean): Omit<ComplexAnswer, "question"> | null {
  interface Part { k: number; at: Cx }
  /** k·|z − at|, or a plain number (at = null). */
  const parts = (e: Expr, sign = 1): ({ k: number; at: Cx | null } | null)[] => {
    if (e.t === "bin" && (e.op === "+" || e.op === "-")) return [...parts(e.a, sign), ...parts(e.b, e.op === "+" ? sign : -sign)];
    if (e.t === "neg") return parts(e.a, -sign);
    if (!lettersIn(e).size) { const c = valueOf(e); return [isReal(c) ? { k: sign * c.re, at: null } : null]; }
    if (e.t === "bin" && e.op === "*" && !lettersIn(e.a).size) { const c = valueOf(e.a); return isReal(c) ? parts(e.b, sign * c.re) : [null]; }
    if (e.t === "bin" && e.op === "/" && !lettersIn(e.b).size) { const c = valueOf(e.b); return isReal(c) ? parts(e.a, sign / c.re) : [null]; }
    if (e.t !== "call" || e.fn !== "abs") return [null];
    try {
      const x = toForm(e.args[0]);
      const ts = list(x.n);
      if (!constantIn(x.d) || ts.some((t) => t.powers[0] > 1 || t.powers[1] || t.powers[2])) return [null];
      const [a, b] = [cx(x.n.re.get("1,0,0") ?? 0, x.n.im.get("1,0,0") ?? 0), cx(x.n.re.get("0,0,0") ?? 0, x.n.im.get("0,0,0") ?? 0)];
      return [{ k: (sign * abs(a)) / abs(constantIn(x.d)!), at: over(mul(b, cx(-1)), a) }];
    } catch { return [null]; }
  };
  const all = [...parts(L), ...parts(R, -1)];
  if (all.some((p) => !p)) return null;
  const far = (all as { k: number; at: Cx | null }[]).filter((p) => p.at) as Part[];
  const c = -(all as { k: number; at: Cx | null }[]).filter((p) => !p.at).reduce((s, p) => s + p.k, 0);
  const name = (at: Cx) => `\\left|${polyTex([mul(at, cx(-1)), cx(1)])}\\right|`;
  const [X, Y] = [V.x, V.y];
  const inside = (at: Cx) => bin("+", square(total([X, constant(-at.re)].slice(0, zero(at.re) ? 1 : 2))), square(total([Y, constant(-at.im)].slice(0, zero(at.im) ? 1 : 2))));
  if (far.length === 1) {
    const [p] = far;
    const radius = c / p.k;
    notes.tell(`$|z-z_1|$ הוא המרחק בין $z$ ל-$z_1$. כאן $z_1=${C(p.at)}$ והמרחק הוא $${W(radius)}$.`);
    if (radius < -1e-12) { notes.tell("מרחק לא יכול להיות שלילי, ולכן **אין פתרון**."); return { steps: notes.steps, answer: "אין פתרון", verified: true, points: [], polygon: false }; }
    if (zero(radius)) { notes.tell(`המרחק הוא אפס רק בנקודה עצמה: $z=${C(p.at)}$.`); return { steps: notes.steps, answer: `z=${C(p.at)}`, verified: holds(p.at), points: [p.at], polygon: false }; }
    notes.say("מציבים $z=x+yi$ ומעלים בריבוע", `${tex(inside(p.at))}=${W(radius ** 2)}`);
    const out = locus(curveOf(circleQuad(pt(p.at), radius ** 2)), notes, holds);
    notes.steps = notes.steps.filter((s) => s.why !== "משלימים לריבוע");
    return { ...out, steps: notes.steps };
  }
  if (far.length !== 2) return null;
  const [p, q] = far;
  const marks = [{ p: pt(p.at), name: "A" }, { p: pt(q.at), name: "B" }];
  if (same(p.at, q.at)) return null;
  if (zero(c) && p.k * q.k < 0) {
    const [k, m] = [Math.abs(p.k), Math.abs(q.k)];
    const equal = sameNumber(k, m);
    const own = (v: number, at: Cx) => `${sameNumber(v, 1) ? "" : W(v)}${name(at)}`;
    const [a, b] = equal ? [1, 1] : k < m ? [1, m / k] : [k / m, 1];
    notes.tell(`אלה המרחקים של $z$ מהנקודות $A=${C(p.at)}$ ו-$B=${C(q.at)}$.`);
    notes.say("המשוואה בין המרחקים", `${own(a, p.at)}=${own(b, q.at)}`);
    if (equal) notes.tell("המרחקים שווים, ולכן $z$ נמצא על **האנך האמצעי** של הקטע $AB$.");
    const [sL, sR] = [a, b].map((v, i) => { const e = inside(i ? q.at : p.at); return sameNumber(v, 1) ? tex(e) : `${W(v * v)}\\left(${tex(e)}\\right)`; });
    notes.say("מציבים $z=x+yi$ ומעלים בריבוע", `${sL}=${sR}`);
    const quad = (at: Cx, w: number): Quad => circleQuad(pt(at), 0).map((v) => v * w * w) as unknown as Quad;
    const [u, v] = [quad(p.at, a), quad(q.at, b)];
    const d0 = u.map((s, i) => { const t = s - v[i]; return zero(t) ? 0 : t; });
    // a circle starts with x², a line has small whole numbers
    const whole = d0.every((t) => Math.abs(t - Math.round(t)) < 1e-9);
    const by = !zero(d0[0]) ? d0[0] : (whole ? d0.reduce((g, t) => gcd(g, Math.round(t)), 0) : 1) * Math.sign(d0.find((t) => !zero(t))!);
    const d = d0.map((t) => t / by + 0) as unknown as Quad;
    notes.say("פותחים סוגריים ומכנסים", `${tex(total([scaled(d[0], square(X)), scaled(d[1], square(Y)), scaled(d[2], X), scaled(d[3], Y), constant(d[4])].filter((_, i) => !zero(d[i]))))}=0`);
    return locus(curveOf(d), notes, holds, marks, equal ? { a: pt(p.at), b: pt(q.at) } : undefined);
  }
  if (sameNumber(p.k, q.k) && c / p.k > 0) {
    const s = c / p.k;
    notes.tell(`זה סכום המרחקים של $z$ מהנקודות $A=${C(p.at)}$ ו-$B=${C(q.at)}$, והוא קבוע.`);
    const known = locusSum(pt(p.at), pt(q.at), s);
    notes.steps.push(...known.steps.slice(1));
    return { steps: notes.steps, answer: curveTex(known.figure.curves[0].curve), verified: known.verified && onCurve(known.figure.curves[0].curve).every((t) => holds(cx(t.x, t.y))), points: [], polygon: false, figure: known.figure };
  }
  return null;
}
