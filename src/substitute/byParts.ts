import { build, factorsOf, isExp, itemExpr, joinLetter, product, show, tidy } from "../analysis/factors";
import { integrate } from "../analysis/integrate";
import { lettersFor, pull, slope } from "../analysis/parts";
import { constant, hasVariable } from "../analysis/poly";
import { quad } from "../analysis/quadrature";
import { normal } from "../analysis/settle";
import { cancel } from "../analysis/simplify";
import { lettersIn } from "../calc/read";
import { bin, call, derive, evaluate, isConstant, num, parseExpr, type Expr } from "../investigate/expr";
import { latexToGgb } from "../solve/latexToGgb";
import { isSum, tex } from "../steps/common";
import { DISTANT, endOf, integralIn, known, SAMPLES, side, type Changed } from "./integral";
import { continued, lastEqual, lastTop } from "./last";

/** Integration by parts of an integral that is on the board: only u is typed. Up to the new integral. Pure. */

const r = String.raw;
const times = (a: Expr, b: Expr) => bin("*", a, b);

/** With a letter in it the exact engine has no answer, so these are the ones that are asked: x^n, e^{ax+b}, sin, cos. */
function withLetters(e: Expr, v: string): Expr | null {
  const { c: k, rest: f } = outside(e, v);
  if (isConstant(f, v)) return product(times(k, { t: "var", name: v }));
  const over = (F: Expr, d: Expr) => product(times(k, bin("/", F, d)));
  if (f.t === "bin" && f.op === "^" && f.a.t === "var" && f.a.name === v && isConstant(f.b, v)) {
    const n = tidy(bin("+", f.b, num(1)), v);
    return over(bin("^", f.a, n), n);
  }
  const inner = isExp(f) ?? (f.t === "call" && /^(sin|cos)$/.test(f.fn) ? f.args[0] : null);
  const d = inner && tidy(derive(inner, v), v);
  if (!d || !isConstant(d, v)) return null;
  return over(isExp(f) ? f : f.t === "call" && f.fn === "sin" ? { t: "neg", a: call("cos", inner!) } : call("sin", inner!), d);
}
const antiderivative = (e: Expr, v: string) => {
  const plain = tidy(e, v);
  return lettersIn(plain).some((l) => l !== v) ? withLetters(plain, v) : integrate(plain, v)?.F ?? null;
};
/** What stays inside the integral, and what goes out of it. */
function outside(e: Expr, v: string): { c: Expr; rest: Expr } {
  const plain = tidy(e, v);
  if (lettersIn(plain).every((l) => l === v)) {
    const { c, rest } = pull(plain, v);
    return { c: constant(c), rest };
  }
  const { c, items } = factorsOf(plain);
  const own = items.filter((i) => !isConstant(itemExpr(i), v));
  return { c: build(c, items.filter((i) => !own.includes(i))), rest: joinLetter(build(1, own), v) };
}

/** "x^2e^x-2" before an integral: what stays, and the number that multiplies it. null when it isn't a number. */
function coefficient(tail: string, v: string): { kept: string; k: Expr } | null {
  const at = lastTop(tail, /[+-]/);
  const text = tail.slice(at + 1).replace(/\\cdot\s*$/, "").trim();
  try {
    const k = text ? parseExpr(latexToGgb(text).ggb) : num(1);
    return isConstant(k, v) ? { kept: tail.slice(0, Math.max(at, 0)).trim(), k: tail[at] === "-" ? { t: "neg", a: k } : k } : null;
  } catch {
    return null;
  }
}

/** The lines of one round: u, v', u', v, and the integral after it. Throws a message for the teacher. */
export function partsOf(latex: string, typed: string): Changed {
  const I = integralIn(latex);
  if (!I) throw new Error("לא מצאתי כאן אינטגרל שמסתיים ב-dx.");
  const { f, v } = I;
  const named = /^\s*([uf])\s*=\s*([\s\S]*)$/.exec(typed);
  if (/=/.test(typed) && !named) throw new Error("כותבים רק את $u$, למשל $u=x$. את $v'$ האתר משלים.");
  const u = side(named?.[2] ?? typed);
  if (isConstant(u, v)) throw new Error(`ב-$u$ צריך להופיע $${v}$, המשתנה של האינטגרל.`);
  const strange = lettersIn(u).find((l) => l !== v && !lettersIn(f).includes(l));
  if (strange) throw new Error(`האות $${strange}$ לא מופיעה באינטגרל.`);
  const [U, W] = named?.[1] === "f" || lettersIn(f).some((l) => /^[uv]$/.test(l)) ? ["f", "g"] : lettersFor(v);

  // ---------- v' and v ----------
  const at = (e: Expr, x: number) => evaluate(e, known(e, v, x));
  const q = bin("/", f, u);
  const points = [...SAMPLES, ...DISTANT].filter((x) => Number.isFinite(at(f, x)) && Number.isFinite(at(q, x)));
  const same = (a: (x: number) => number, b: (x: number) => number) => points.length > 0 && points.every((x) => { const [p, y] = [a(x), b(x)]; return Math.abs(p - y) <= 1e-6 * (1 + Math.abs(p)); });
  const forms = [() => tidy(q, v), () => cancel(q, v), () => normal(q, v)]
    .flatMap((make) => { try { const e = make(); return same((x) => at(e, x), (x) => at(q, x)) ? [e] : []; } catch { return []; } })
    .sort((a, b) => tex(a).length - tex(b).length);
  let [dv, V]: [Expr | undefined, Expr | null] = [forms[0], null];
  for (const e of forms) {
    V = antiderivative(e, v);
    if (V) { dv = e; break; }
  }
  if (!dv) throw new Error("לא הצלחתי לקרוא את הבחירה הזאת. כדאי לבחור $u$ שהוא אחד הגורמים שבתוך האינטגרל.");
  if (!V) throw new Error(`בבחירה הזאת $${W}'=${tex(dv)}$, ולא מצאתי את $${W}$. כדאי לבחור $${U}$ אחר.`);
  const du = slope(u, v);
  const { c, rest } = outside(times(V, du), v);
  if (!same((x) => at(derive(V!, v), x), (x) => at(dv!, x)) || !same((x) => at(times(c, rest), x), (x) => at(V!, x) * at(derive(u, v), x))) throw new Error("הבדיקה המספרית לא אישרה את הבחירה הזאת. כדאי לבחור $u$ אחר.");

  // ---------- the limits ----------
  const notes: string[] = [];
  if (I.from !== undefined) {
    const ends = [endOf(I.from), endOf(I.to!)];
    const [a, b] = ends.map((e) => e.value);
    const A = (x: number) => at(u, x) * at(V!, x);
    if (Number.isFinite(a) && Number.isFinite(b)) {
      const inside = Array.from({ length: 119 }, (_, k) => a + ((k + 1) / 120) * (b - a));
      const wrong = new Error("בתוך התחום של האינטגרל יש נקודה שבה הביטוי לא מוגדר, ולכן אי אפשר להציב גבולות פעם אחת. מחלקים קודם לשני אינטגרלים.");
      if (!inside.every((x) => Number.isFinite(at(f, x)) && Number.isFinite(A(x)))) throw wrong;
      const [old, now] = [quad((x) => at(f, x), a, b), A(b) - A(a) - quad((x) => at(c, x) * at(rest, x), a, b)];
      if (Number.isFinite(old) && Number.isFinite(now) && Math.abs(old - now) > 1e-4 * (1 + Math.abs(old))) throw wrong;
    }
    const open = ends.filter((e) => !Number.isFinite(e.value) || !Number.isFinite(A(e.value)));
    if (open.length) notes.push(`${open.map((e) => `ב-$${v}=${e.tex}$`).join(" וגם ")} הסוגריים המרובעים הם גבול, ולא הצבה.`);
  }

  // ---------- the new line ----------
  const before = continued(I.before);
  const cut = lastEqual(before) + 1;
  const tail = before.slice(cut).trim();
  const found = coefficient(tail, v);
  const { kept, k } = found ?? { kept: "", k: num(1) };
  const around = I.from === undefined ? "" : `_{${I.from}}^{${I.to}}`;
  /** A term with its sign, which isn't written at the start. */
  const term = (e: Expr, write: (t: string) => string, first: boolean) => {
    const less = !isSum(e) && tex(e).startsWith("-");
    const t = write(tex(less ? product({ t: "neg", a: e }) : e));
    return `${less ? "-" : first ? "" : "+"}${t}`;
  };
  const uv = product(times(k, times(u, V)));
  const first = term(uv, (t) => (around ? r`\left[${t}\right]${around}` : isSum(uv) && kept ? r`\left(${t}\right)` : t), !kept);
  const less = product({ t: "neg", a: times(k, c) });
  const integral = show(rest, v).replace(/^\\int/, () => r`\int${around}`);
  const second = term(less, (t) => (t === "1" ? integral : `${!hasVariable(less) || !isSum(less) ? t : r`\left(${t}\right)`}${integral}`), false);
  const body = `${kept}${first}${second}`;
  return {
    lines: [
      [`${U}=${tex(u)}`, `${W}'=${tex(dv)}`, `${U}'=${tex(du)}`, `${W}=${tex(V)}`].join(r`,\quad `),
      `${I.before ? before.slice(0, cut) || "=" : `${latex.trim()}=`}${found ? body : r`${tail}\left(${body}\right)`}`,
    ],
    notes,
  };
}

/** What can be u: each factor, the product of the others, and one power less when the whole power has no v (x²·x e^{x²}). */
export function choicesOf(latex: string): { latex: string; typed: string }[] {
  const I = integralIn(latex);
  if (!I) return [];
  const works = (u: string) => { try { partsOf(latex, `u=${u}`); return true; } catch { return false; } };
  const items = factorsOf(tidy(I.f, I.v)).items.filter((i) => !isConstant(i.base, I.v));
  const write = (list: typeof items) => tex(build(1, list));
  const all = [
    ...items.map((i) => { const whole = write([i]); return i.power > 1 && !works(whole) ? write([{ ...i, power: i.power - 1 }]) : whole; }),
    ...(items.length > 2 ? items.map((i) => write(items.filter((j) => j !== i))) : []),
  ];
  /** Whether what is typed by hand is read as the same expression. */
  const reads = (typed: string, u: string) => { try { return JSON.stringify(side(typed)) === JSON.stringify(side(u)); } catch { return false; } };
  return [...new Set(all)].filter(works).map((u) => {
    // as it's typed by hand, when that is enough
    const typed = u.replace(/\\(?:left|right|cdot)/g, " ").replace(/\\([a-z]+)/g, "$1").replace(/\{(\w)\}/g, "$1").replace(/\s+/g, " ").replace(/ \)/g, ")").trim();
    return { latex: u, typed: !/[{\\]|frac|sqrt/.test(typed) && reads(typed, u) ? `u=${typed}` : `u=${u}` };
  });
}
