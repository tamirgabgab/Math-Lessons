import { factorsOf, itemExpr } from "../analysis/factors";
import { constant, hasVariable, scaled, termsOf, total } from "../analysis/poly";
import { bin, derive, evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { isLong, isSum, Notes, NoWay, parts, tex, wrapped, type Solved } from "./common";
import { agrees, envsFor, LetterLimit } from "./letterLimit";
import { solveLimit } from "./limit";
import { tidy } from "./masks";

/** The derivative from its definition: a limit of the difference quotient. */
export type Form = "h" | "x";
export interface Definition {
  f: Expr;
  v: string;
  name: string;
  /** The point, or null for f'(x) at every x. */
  at: Expr | null;
  /** h → 0, or x → x₀. The second one is only for a point. */
  form: Form;
}

const id = (e: Expr) => JSON.stringify(e);
const usesWave = (e: Expr) => parts(e, (x) => (x.t === "call" && x.fn !== "sqrt" && hasVariable(x)) || (x.t === "bin" && x.op === "^" && hasVariable(x.b))).length > 0;

export function solveDefinition({ f, v, name, at, form }: Definition): Solved {
  const f1 = `${name}'`;
  return at ? atPoint(at) : everywhere();

  // ---------- at a point ----------

  function atPoint(a: Expr): Solved {
    const y = tex(a);
    const value = evaluate(f, { [v]: evaluate(a, {}) });
    if (!Number.isFinite(value)) throw new NoWay(`הפונקציה לא מוגדרת ב-$${v}=${y}$, ולכן אין בה נגזרת בנקודה הזאת`);
    const here = simple(substitute(f, v, a));
    const h = v === "h" ? "k" : "h";
    const notes = new Notes();
    const head = `${f1}\\left(${y}\\right)`;
    const [u, to, moved, below] = form === "h"
      ? [h, num(0), substitute(f, v, evaluate(a, {}) === 0 ? variable(h) : bin("+", a, variable(h))), variable(h)] as const
      : [v, a, f, bin("-", variable(v), a)] as const;
    notes.say(form === "h" ? "ההגדרה של הנגזרת בנקודה" : "ההגדרה של הנגזרת בנקודה, כש-$x$ שואף לנקודה", form === "h"
      ? `${head}=\\lim_{${h}\\to 0}\\frac{${name}\\left(${y}+${h}\\right)-${name}\\left(${y}\\right)}{${h}}`
      : `${head}=\\lim_{${v}\\to ${y}}\\frac{${name}\\left(${v}\\right)-${name}\\left(${y}\\right)}{${tex(below)}}`);
    notes.say("הערך של הפונקציה בנקודה", `${name}\\left(${y}\\right)=${tex(isLong(tex(constant(value))) ? here : constant(value))}`);
    const quotient = bin("/", minus(moved, here), below);
    const [left, right] = [-1, 1].map((k) => Number.isFinite(evaluate(f, { [v]: evaluate(a, {}) + k * 1e-4 })));
    if (!left && !right) throw new NoWay("הפונקציה לא מוגדרת בסביבת הנקודה");
    const side = left && right ? null : right ? 1 : -1;
    if (side) notes.tell(`הפונקציה מוגדרת רק ${side > 0 ? "מימין" : "משמאל"} לנקודה, ולכן מחשבים גבול חד־צדדי.`);
    // the way without L'Hôpital's rule first: the rule needs the derivative that is looked for
    const s = direct() ?? solveLimit({ f: quotient, v: u, to, side });
    s.steps.forEach((x, i) => notes.steps.push(i === 0 ? { ...x, why: "מציבים בהגדרה", latex: x.latex?.startsWith(head) ? x.latex : `${head}=${x.latex}` } : x));
    const circular = s.steps.some((x) => /לופיטל/.test(x.why ?? ""));
    function direct(): Solved | null {
      const own = new Notes();
      const way = new LetterLimit({ v: u, to, side }, u, own, false, `${head}=`);
      way.write("", quotient);
      const found = way.go(quotient);
      return found && { steps: own.steps, answer: tex(found), verified: agrees(quotient, { v: u, to, side }, found) };
    }
    const none = /לא קיים|infty/.test(s.answer);
    if (none) notes.tell(`הגבול ${/infty/.test(s.answer) ? "אינסופי" : "לא קיים"}, ולכן **${name} לא גזירה ב-$${v}=${y}$**.`);
    else notes.aside("התשובה", `${head}=${s.answer}`);
    let checked = s.verified;
    if (!none) {
      const [x0, d] = [evaluate(a, {}), 1e-5];
      const F = (x: number) => evaluate(f, { [v]: x });
      const slope = (F(x0 + d) - F(x0 - d)) / (2 * d);
      const own = numberOf(s.answer);
      checked &&= own === null || !Number.isFinite(slope) || Math.abs(slope - own) < 1e-3 * (1 + Math.abs(own));
    }
    return { steps: notes.steps, answer: none ? `${name} לא גזירה ב-${v}=${y}` : `${head}=${s.answer}`, verified: checked, note: circular ? "כלל לופיטל משתמש בנגזרת עצמה, ולכן בתשובה לפי ההגדרה הוא משמש רק לבדיקה." : undefined };
  }

  // ---------- at every x ----------

  function everywhere(): Solved {
    const h = v === "h" ? "k" : "h";
    const notes = new Notes();
    const head = `${f1}\\left(${v}\\right)`;
    const H = variable(h);
    const shift = (e: Expr) => substitute(e, v, bin("+", variable(v), H));
    notes.say("הפונקציה", `${name}\\left(${v}\\right)=${tex(f)}`);
    notes.say("ההגדרה של הנגזרת", `${head}=\\lim_{${h}\\to 0}\\frac{${name}\\left(${v}+${h}\\right)-${name}\\left(${v}\\right)}{${h}}`);
    const place = { v: h, to: num(0), side: null };
    const quotient = (g: Expr) => bin("/", minus(shift(g), g), H);
    const value = whole(f, head, 0);
    const T = isSum(value) ? value : tidy(value, v);
    if (notes.steps.length < 3 || !notes.steps[notes.steps.length - 1].latex?.endsWith(`=${tex(T)}`)) notes.say("התשובה", `${head}=${tex(T)}`);
    const letters = [...new Set(JSON.stringify(f).match(/"name":"([^"]+)"/g)?.map((x) => x.slice(8, -1)) ?? [])];
    const d = derive(f, v);
    let good = 0;
    let bad = 0;
    for (const env of envsFor([v, ...letters.filter((x) => x !== v && x !== "e" && x !== "pi")])) {
      const [p, q] = [evaluate(T, env), evaluate(d, env)];
      if (!Number.isFinite(p) || !Number.isFinite(q)) continue;
      if (Math.abs(p - q) < 1e-7 * (1 + Math.abs(q))) good++; else bad++;
    }
    return { steps: notes.steps, answer: `${head}=${tex(T)}`, verified: good > 1 && !bad };

    /** The limit of the difference quotient of g. `label` is its name at the start of the chain. */
    function whole(g: Expr, label: string, depth: number): Expr {
      if (depth > 4) throw new NoWay("הפונקציה מורכבת מדי לגזירה לפי ההגדרה. אפשר לגזור אותה לפי הכללים");
      if (!hasVariable(g) || !JSON.stringify(g).includes(`"${v}"`)) return num(0);
      // terms of different kinds: each has its own limit
      const list = termsOf(g).filter((t) => JSON.stringify(t).includes(`"name":"${v}"`));
      const plain = list.filter((t) => !usesWave(t) && !parts(t, (x) => x.t === "call").length);
      const rest = list.filter((t) => !plain.includes(t));
      const groups = [...(plain.length ? [total(plain)] : []), ...rest];
      const kinds = plain.length ? rest.length + 1 : rest.length;
      if (kinds > 1) {
        const one = depth === 0 ? "" : label;
        notes.say("הגבול של סכום הוא סכום הגבולות, ולכן מחשבים לכל חלק בנפרד", `${label}=${groups.map((x) => (x.t === "neg" ? `\\left(${tex(x)}\\right)'` : isSum(x) ? `\\left(${tex(x)}\\right)'` : `\\left(${tex(x)}\\right)'`)).join("+")}`);
        const found = groups.map((x) => whole(x, `\\left(${tex(x)}\\right)'`, depth + 1));
        const out = total(found);
        notes.say("מחברים", `${one || head}=${tex(out)}`);
        return out;
      }
      return single(groups[0], label, depth);
    }

    function single(g: Expr, label: string, depth: number): Expr {
      const { c, items } = factorsOf(g);
      const inX = items.filter((i) => JSON.stringify(i.base).includes(`"name":"${v}"`));
      const factor = scaled(c, items.filter((i) => !inX.includes(i)).reduce<Expr>((a, i) => bin("*", a, itemExpr(i)), num(1)));
      const isOne = factor.t === "num" && Math.abs(factor.v) === 1;
      const waves = inX.filter((i) => usesWave(itemExpr(i)));
      const needsParts = waves.length > 0 && (inX.length > 1 || waves[0].power !== 1);
      if (needsParts) return product(g, label, depth, factor);
      const s = new LetterLimit(place, v, notes, false, `${label}=`);
      const q = quotient(g);
      s.write("מציבים את הפונקציה בהגדרה", q);
      if (!isOne && waves.length) {
        const inner = inX.map(itemExpr).reduce((a, b) => bin("*", a, b));
        s.write("המספר הקבוע יוצא מחוץ לגבול", q, `${wrapped(factor)}\\cdot \\frac{${tex(minus(shift(inner), inner))}}{${h}}`);
        const out = s.go(bin("*", factor, quotient(inner)));
        if (out) return out;
      } else {
        const out = s.go(q);
        if (out) return out;
      }
      throw new NoWay("לא מצאתי דרך לחשב את הגבול הזה ישירות מההגדרה. אפשר לגזור לפי הכללים");
    }

    /** u·v: the product rule, which comes from adding and subtracting u(x + h)·v(x). */
    function product(g: Expr, label: string, depth: number, factor: Expr): Expr {
      const isOne = factor.t === "num" && factor.v === 1;
      const items = factorsOf(g).items.filter((i) => JSON.stringify(i.base).includes(`"name":"${v}"`));
      // sin²x is sin x · sin x, and a denominator is a factor with a power of −1
      const [first, ...others] = items.flatMap((i) => (Number.isInteger(i.power) && i.power > 1 && usesWave(i.base) ? Array.from({ length: i.power }, () => i.base) : [itemExpr(i)]));
      const [p, q] = [first, others.reduce((a, b) => bin("*", a, b))];
      const A = (e: Expr) => tex(e);
      if (q.t === "bin" && q.op === "/" && usesWave(q.b)) throw new NoWay("מנה כזאת לפי ההגדרה ארוכה מאוד. גוזרים אותה לפי כלל המנה, בבחירה \"גוזרים\"");
      const k = isOne ? "" : `${wrapped(factor)}\\cdot `;
      notes.say("מציבים את הפונקציה בהגדרה", `${label}=\\lim_{${h}\\to 0}${k ? ` ${k}` : " "}\\frac{${wrapped(shift(p))}\\cdot ${wrapped(shift(q))}-${wrapped(p)}\\cdot ${wrapped(q)}}{${h}}`);
      notes.say(`מוסיפים ומחסירים $${wrapped(shift(p))}\\cdot ${wrapped(q)}$, כדי שבכל שבר ישתנה רק גורם אחד`, `=${k ? k : ""}\\lim_{${h}\\to 0}\\left[${wrapped(shift(p))}\\cdot\\frac{${A(minus(shift(q), q))}}{${h}}+${wrapped(q)}\\cdot\\frac{${A(minus(shift(p), p))}}{${h}}\\right]`);
      notes.tell(`כש-$${h}\\to 0$: $${tex(shift(p))}\\to ${tex(p)}$. נשארו שני גבולות, וכל אחד מהם הוא נגזרת של גורם אחד.`);
      const same = id(p) === id(q);
      const dq = whole(q, `\\left(${tex(q)}\\right)'`, depth + 1);
      const dp = same ? dq : whole(p, `\\left(${tex(p)}\\right)'`, depth + 1);
      const out = tidy(bin("*", factor, bin("+", bin("*", p, dq), bin("*", q, dp))), v);
      notes.say("מציבים את שני הגבולות", `${label}=${k}${k ? "\\left(" : ""}${wrapped(p)}\\cdot ${wrapped(dq)}+${wrapped(q)}\\cdot ${wrapped(dp)}${k ? "\\right)" : ""}=${tex(out)}`);
      return out;
    }
  }
}

/** A sine or a logarithm of the point stays as it is, so that it can be compared with the one at x. */
const simple = (e: Expr): Expr => (e.t === "call" && !/^(sqrt|abs)$/.test(e.fn) ? e : tidy(e, "x"));

/** a − b with the brackets that it needs. */
const minus = (a: Expr, b: Expr): Expr => (b.t === "num" && b.v === 0 ? a : { t: "bin", op: "-", a, b });

function numberOf(latex: string): number | null {
  const plain = latex.replace(/\s/g, "");
  if (/^-?\d+(\.\d+)?$/.test(plain)) return Number(plain);
  const m = /^(-?)\\frac\{(\d+)\}\{(\d+)\}$/.exec(plain);
  return m ? (m[1] ? -1 : 1) * (Number(m[2]) / Number(m[3])) : null;
}
