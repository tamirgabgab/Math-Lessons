import { build, factorsOf, type Item } from "../analysis/factors";
import { constant, degree, fromPoly, hasVariable, scaled, termsOf, toPoly, total, type Poly } from "../analysis/poly";
import { bin, call, evaluate, factorial, num, type Expr } from "../investigate/expr";
import { at, close, fraction, Notes, NoWay, parts, replacePart, tex, wrapped, type Solved } from "./common";
import { ALL, solveIt } from "./equation";
import { solveInequality, type Relation } from "./inequality";
import type { Root } from "./sets";

/**
 * Equations and inequalities with n! and with binomial coefficients. The unknown is a whole number, so an ordinary
 * search for roots finds nothing: the factorials are reduced to a common one, and what is left is solved and checked.
 */
type Call = Extract<Expr, { t: "call" }>;
const isFact = (x: Expr): x is Call => x.t === "call" && x.fn === "fact";
const isChoose = (x: Expr): x is Call => x.t === "call" && x.fn === "nCr";
export const holdsFactorial = (...list: readonly Expr[]) => list.some((e) => parts(e, (x) => (isFact(x) || isChoose(x)) && hasVariable(x)).length > 0);

/** How far the values are tried one by one. */
const FAR = 150;
const NATURAL = Array.from({ length: FAR + 1 }, (_, n) => n);
const same = (a: number, b: number) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
const HOLDS: Record<Relation, (a: number, b: number) => boolean> = {
  "<": (a, b) => a < b && !same(a, b), ">": (a, b) => a > b && !same(a, b), "\\le ": (a, b) => a < b || same(a, b), "\\ge ": (a, b) => a > b || same(a, b),
};
const inList = (v: string, xs: readonly number[]) => (xs.length === 1 ? `${v}=${xs[0]}` : xs.map((x, i) => `${v}_{${i + 1}}=${x}`).join(",\\quad "));

/** n(n − 1)/2, and not a half in front. */
const over = (c: number, items: readonly Item[]): Expr => {
  const f = fraction(c, 5040);
  return f && f[1] > 1 && !items.some((i) => i.power < 0) ? bin("/", build(f[0], items), num(f[1])) : build(c, items);
};

/** One term as (a product without factorials) · n!^power. */
interface Piece { rest: Expr; power: number }
interface Shape {
  /** Both sides without binomials, and then with the larger factorials opened. */
  opened: [Expr, Expr];
  pieces: [Piece[], Piece[]];
  /** The factorial that is left: (n − 1)!. */
  low: Expr | null;
}

export function solveFactorial(L: Expr, rel: Relation | "=", R: Expr, v: string): Solved {
  const notes = new Notes();
  const write = (a: Expr, b: Expr, r: string = rel) => `${tex(a)}${r}${tex(b)}`;
  notes.say(rel === "=" ? "המשוואה" : "אי־השוויון", write(L, R));
  const inside = [...parts(L, isFact), ...parts(R, isFact)].flatMap((x) => (x as Call).args).concat([...parts(L, isChoose), ...parts(R, isChoose)].flatMap((x) => { const [n, k] = (x as Call).args; return [k, bin("-", n, k)]; }));
  const legal = (n: number) => inside.every((e) => { const y = at(e, v, n); return y >= 0 && Number.isInteger(y); });
  const defined = (n: number) => legal(n) && Number.isFinite(at(L, v, n)) && Number.isFinite(at(R, v, n));
  const allowed = NATURAL.filter(defined);
  if (!allowed.length) throw new NoWay("אין מספר טבעי שבו כל העצרות מוגדרות");
  const [low, high] = [allowed[0], allowed[allowed.length - 1]];
  // (2n)! is too large for the computer from some n on, but it is defined
  const bounded = !NATURAL.some((n) => n > high && legal(n)) && high < FAR - 10;
  const domain = `${bounded ? `${low}\\le ${v}\\le ${high}` : `${v}\\ge ${low}`}`;
  const steady = allowed.every((n, i) => i === 0 || n === allowed[i - 1] + 1);
  notes.aside(`עצרת מוגדרת רק למספר שלם שאינו שלילי, ולכן $${v}$ שלם${steady ? " ומתקיים" : ""}`, steady ? domain : `${v}\\in\\{${allowed.slice(0, 4).join(",")}${allowed.length > 4 ? ",\\dots " : ""}\\}`);
  const truth = allowed.filter((n) => (rel === "=" ? same(at(L, v, n), at(R, v, n)) : HOLDS[rel](at(L, v, n), at(R, v, n))));

  if (rel !== "=") return inequality(rel);
  let always = false;
  const found = symmetric() ?? equalFactorials() ?? notes.attempt(bySteps) ?? table();
  if (always) {
    notes.say("המשוואה נכונה לכל מספר טבעי שבו היא מוגדרת", domain);
    return { steps: notes.steps, answer: domain, verified: truth.length === allowed.length };
  }
  const good = [...new Set(found)].filter((n) => Number.isInteger(n) && (n > FAR || defined(n))).sort((a, b) => a - b);
  const bad = found.filter((n) => !good.includes(n));
  for (const n of bad) notes.aside(Number.isInteger(n) ? "לא בתחום ההגדרה, ולכן נפסל" : "לא מספר שלם, ולכן נפסל", `${v}=${tex(constant(n))}\\ \\times`);
  const answer = good.length ? inList(v, good) : "אין פתרון";
  if (good.length) {
    notes.say("התשובה", answer);
    const n = good[good.length - 1];
    if (n <= 20) notes.aside("בדיקה בהצבה", `${v}=${n}:\\quad ${written(L, n)}=${tex(constant(at(L, v, n)))}${hasVariable(R) ? `,\\quad ${written(R, n)}=${tex(constant(at(R, v, n)))}` : ""}`);
  } else notes.tell("**אין פתרון במספרים טבעיים.**");
  const near = good.filter((n) => n <= FAR);
  return { steps: notes.steps, answer, verified: near.length === truth.length && near.every((n, i) => n === truth[i]), solutions: good.map((n) => ({ [v]: { expr: num(n), value: n } })) };

  /** The left side with the number inside: 5! and \binom{10}{2}. */
  function written(e: Expr, n: number): string {
    const put = (x: Expr): Expr => (isFact(x) || isChoose(x) ? { ...x, args: x.args.map((a) => num(evaluate(a, { [v]: n }))) } : x.t === "neg" ? { t: "neg", a: put(x.a) } : x.t === "bin" ? (parts(x, (y) => isFact(y) || isChoose(y)).length ? { ...x, a: put(x.a), b: put(x.b) } : num(evaluate(x, { [v]: n }))) : hasVariable(x) ? num(evaluate(x, { [v]: n })) : x);
    return tex(put(e));
  }

  // ---------- the ways ----------

  /** C(n,a) = C(n,b): a = b, or a + b = n. */
  function symmetric(): number[] | null {
    if (!isChoose(L) || !isChoose(R) || JSON.stringify(L.args[0]) !== JSON.stringify(R.args[0])) return null;
    const [n, a] = L.args;
    const b = R.args[1];
    if (!hasVariable(a) && !hasVariable(b)) {
      if (same(evaluate(a, {}), evaluate(b, {}))) return null;
      const sum = evaluate(a, {}) + evaluate(b, {});
      notes.say("מקדמים בינומיים באותה שורה של משולש פסקל שווים רק כשהם באותו מקום, או במקומות סימטריים: $\\binom{n}{k}=\\binom{n}{n-k}$", `${tex(a)}+${tex(b)}=${tex(n)}`);
      return roots(n, num(sum));
    }
    if (hasVariable(n)) return null;
    notes.say("מקדמים בינומיים באותה שורה של משולש פסקל שווים כשהם באותו מקום, או במקומות סימטריים: $\\binom{n}{k}=\\binom{n}{n-k}$", `${tex(a)}=${tex(b)}\\ \\lor\\ ${tex(a)}+${tex(b)}=${tex(n)}`);
    const out: number[] = [];
    for (const [x, y, why] of [[a, b, "האפשרות הראשונה: אותו מקום"], [bin("+", a, b), n, "האפשרות השנייה: מקומות סימטריים"]] as const) {
      const [p, q] = [toPoly(x, v), toPoly(y, v)];
      if (!p || !q) return null;
      notes.say(why, `${tex(fromPoly(p, v))}=${tex(fromPoly(q, v))}`);
      const got = roots(x, y);
      if (!got.length) notes.tell("אין כאן פתרון.");
      out.push(...got);
    }
    return out;
  }

  /** (2n − 1)! = (n + 3)!: from 1 on, the factorials are all different. */
  function equalFactorials(): number[] | null {
    if (!isFact(L) || !isFact(R) || !hasVariable(L) || !hasVariable(R)) return null;
    const [a, b] = [toPoly(L.args[0], v), toPoly(R.args[0], v)];
    if (!a || !b || degree(a) !== 1 || degree(b) !== 1 || a[1] === b[1]) return null;
    notes.say("עצרות שוות רק כשהמספרים שבתוכן שווים", `${tex(L.args[0])}=${tex(R.args[0])}`);
    const out = roots(L.args[0], R.args[0]);
    const pair = allowed.filter((n) => [at(L.args[0], v, n), at(R.args[0], v, n)].sort().join() === "0,1");
    if (pair.length) notes.aside("יש גם מקרה אחד יוצא דופן: $0!=1!=1$", inList(v, pair));
    return [...out, ...pair];
  }

  /** Everything over one factorial. When it cancels, an ordinary equation is left. */
  function bySteps(): number[] | null {
    const shape = reduce();
    if (!shape) return null;
    const { pieces, low: base } = shape;
    const powers = [...new Set(pieces.flat().map((p) => p.power))];
    if (powers.length === 1 || !base) {
      const [l, r] = pieces.map((side) => total(side.map((p) => p.rest)));
      if (powers[0] !== 0 && base) notes.say(`מחלקים ב-$${tex(base)}$, שאינו אפס`, write(l, r));
      else notes.say("העצרות מצטמצמות", write(l, r));
      return roots(l, r);
    }
    // c · g! + d = 0
    const all = [...pieces[0], ...pieces[1].map((p) => ({ ...p, rest: scaled(-1, p.rest) }))];
    if (powers.every((p) => p === 0 || p === 1) && all.some((p) => p.power && hasVariable(p.rest))) {
      const top = total(all.filter((p) => p.power).map((p) => p.rest));
      const p = toPoly(top, v);
      notes.say("מוציאים את העצרת כגורם משותף", `${wrapped(p ? fromPoly(p, v) : top)}\\cdot ${tex(base)}=${tex(total(all.filter((x) => !x.power).map((x) => scaled(-1, x.rest))))}`);
      return table();
    }
    if (powers.some((p) => p < 0 || p > 2) || all.some((p) => p.power > 0 && hasVariable(p.rest))) return null;
    const p: Poly = [0, 0, 0];
    for (const x of all) { if (hasVariable(x.rest)) return null; p[x.power] += evaluate(x.rest, {}); }
    const values = p[2] ? quadraticIn(base, p) : [-p[0] / p[1]];
    if (!values) return null;
    if (!p[2] && !(isFact(L) && !hasVariable(R))) notes.say("מבודדים את העצרת", `${tex(base)}=${tex(constant(values[0]))}`);
    return values.flatMap((value) => factorialEquals(base as Call, value));
  }

  function quadraticIn(base: Expr, p: Poly): number[] | null {
    const t = v === "t" ? "u" : "t";
    notes.say(`מציבים $${t}=${tex(base)}$`, `${tex(fromPoly(p, t))}=0`);
    const found = solveIt(fromPoly(p, t), num(0), t, notes);
    if (found === ALL) return null;
    return found.map((r) => r.value);
  }

  /** g! = 120 */
  function factorialEquals(base: Call, value: number): number[] {
    const g = base.args[0];
    const m = NATURAL.slice(1, 20).find((k) => same(factorial(k), value));
    if (value === 1) {
      notes.say("יש שני מספרים שהעצרת שלהם היא 1", `0!=1!=1\\ \\Rightarrow\\ ${tex(g)}=0\\ \\lor\\ ${tex(g)}=1`);
      return [...roots(g, num(0), true), ...roots(g, num(1), true)];
    }
    if (!m) {
      const k = NATURAL.slice(1, 25).findIndex((n) => factorial(n) > value);
      notes.aside(value < 1 ? "עצרת היא תמיד 1 או יותר, ולכן אין כאן פתרון" : "המספר הזה נופל בין שתי עצרות עוקבות, ולכן הוא לא עצרת של שום מספר", value < 1 ? `${tex(base)}=${tex(constant(value))}` : `${k}!=${factorial(k)}<${tex(constant(value))}<${factorial(k + 1)}=${k + 1}!`);
      return [];
    }
    notes.say(`כותבים את המספר כעצרת: מחלקים ב-2, ב-3, ב-4 וכן הלאה עד שמגיעים ל-1`, `${tex(constant(value))}=${m <= 7 ? `${Array.from({ length: m }, (_, i) => i + 1).join("\\cdot ")}=` : ""}${m}!`);
    notes.say("עצרות שוות, ולכן גם המספרים שבתוכן שווים", `${tex(g)}=${m}`);
    return g.t === "var" ? [m] : roots(g, num(m));
  }

  /** The last way: the values one after the other. */
  function table(): number[] {
    const last = truth.length ? truth[truth.length - 1] + 1 : allowed.find((n) => at(L, v, n) > at(R, v, n)) ?? allowed[Math.min(5, allowed.length - 1)];
    const shown = allowed.filter((n) => n <= last).slice(-8);
    if (shown.some((n) => Math.abs(at(L, v, n)) > 1e12 || Math.abs(at(R, v, n)) > 1e12)) throw new NoWay("לא מצאתי דרך לפתור את המשוואה הזאת בצעדים");
    notes.aside("מציבים מספרים טבעיים אחד אחרי השני", rows(shown));
    if (!bounded) notes.tell("משם והלאה אגף אחד גדל מהר יותר מהשני, ולכן אין פתרונות נוספים.");
    return truth;
  }
  function rows(shown: readonly number[]): string {
    const line = (name: string, f: (n: number) => string) => `${name} & ${shown.map(f).join(" & ")}`;
    return `\\begin{array}{|c|${"c|".repeat(shown.length)}} \\hline ${line(v, String)} \\\\ \\hline ${line(tex(L), (n) => tex(constant(at(L, v, n))))} \\\\ \\hline ${hasVariable(R) ? `${line(tex(R), (n) => tex(constant(at(R, v, n))))} \\\\ \\hline ` : ""}\\end{array}`;
  }

  // ---------- what is shared ----------

  function roots(l: Expr, r: Expr, quiet = false): number[] {
    const inner = quiet ? new Notes() : notes;
    const got = solveIt(l, r, v, inner);
    if (got === ALL) { always = true; return []; }
    return (got as Root[]).map((x) => (close(x.value, Math.round(x.value)) ? Math.round(x.value) : x.value));
  }

  /** Opens the binomials and the larger factorials, down to the smallest one. */
  function reduce(): Shape | null {
    const choose = (e: Expr): Expr => parts(e, isChoose).reverse().reduce((out, x) => {
      const [n, k] = (x as Call).args;
      const p = toPoly(bin("-", n, k), v);
      // 10 − k, and not −k + 10
      const rest = p ? (degree(p) === 1 && p[1] < 0 ? bin("-", constant(p[0]), fromPoly([0, -p[1]], v)) : fromPoly(p, v)) : bin("-", n, k);
      return replacePart(out, x, { t: "bin", op: "/", a: call("fact", n), b: bin("*", call("fact", k), call("fact", rest)) });
    }, e);
    const plain: [Expr, Expr] = [choose(L), choose(R)];
    if (JSON.stringify(plain) !== JSON.stringify([L, R])) notes.say("המקדם הבינומי: $\\binom{n}{k}=\\frac{n!}{k!\\,(n-k)!}$", write(...plain));
    const facts = [...parts(plain[0], isFact), ...parts(plain[1], isFact)].filter(hasVariable) as Call[];
    const lines = facts.map((f) => toPoly(f.args[0], v));
    if (lines.length === 1 && isFact(plain[0]) && !hasVariable(plain[1])) return { opened: plain, low: facts[0], pieces: [[{ rest: num(1), power: 1 }], [{ rest: plain[1], power: 0 }]] };
    if (lines.some((p) => !p || degree(p) !== 1 || p[1] !== lines[0]![1])) return null;
    const least = Math.min(...lines.map((p) => p![0]));
    if (lines.some((p) => !Number.isInteger(p![0] - least) || p![0] - least > 10)) return null;
    const slope = lines[0]![1];
    const base = call("fact", fromPoly([least, slope], v));
    const open = (f: Call): Expr => {
      const b = toPoly(f.args[0], v)![0];
      return Array.from({ length: b - least }, (_, i) => fromPoly([b - i, slope], v)).concat(base).reduce((x, y) => bin("*", x, y));
    };
    const opened = plain.map((side) => facts.reduce((e, f) => replacePart(e, f, open(f)), side)) as [Expr, Expr];
    notes.say("פותחים את העצרת הגדולה עד לקטנה: $n!=n\\cdot(n-1)!$", write(...opened));
    const id = JSON.stringify(base);
    const piece = (t: Expr): Piece | null => {
      const { c, items } = factorsOf(t);
      const power = items.filter((i) => JSON.stringify(i.base) === id).reduce((s, i) => s + i.power, 0);
      const rest: Item[] = items.filter((i) => JSON.stringify(i.base) !== id);
      return rest.some((i) => parts(i.base, isFact).some(hasVariable)) ? null : { rest: over(c, rest), power };
    };
    const pieces = opened.map((side) => termsOf(side).filter((t) => t.t !== "num" || t.v !== 0).map(piece));
    if (pieces.flat().some((p) => !p)) return null;
    return { opened, low: base, pieces: pieces as [Piece[], Piece[]] };
  }

  // ---------- inequalities ----------

  function inequality(sign: Relation): Solved {
    const shape = notes.attempt(reduce);
    const powers = shape ? [...new Set(shape.pieces.flat().map((p) => p.power))] : [];
    let shown = false;
    if (shape && powers.length === 1) {
      const [l, r] = shape.pieces.map((side) => total(side.map((p) => p.rest)));
      notes.say(powers[0] && shape.low ? `מחלקים ב-$${tex(shape.low)}$, שהוא חיובי, ולכן הסימן לא משתנה` : "העצרות מצטמצמות", write(l, r));
      const s = solveInequality(l, sign, r, v);
      const inner = s.steps.slice(1).filter((x) => x.why !== "התשובה");
      inner.forEach((x) => notes.steps.push(x));
      notes.aside("הפתרון במספרים ממשיים", s.answer === "אין פתרון" ? "\\varnothing" : s.answer);
      shown = true;
    }
    const turn = allowed.map((n, i) => i > 0 && truth.includes(n) !== truth.includes(allowed[i - 1])).lastIndexOf(true);
    if (!shown) {
      const mid = turn < 0 ? 1 : turn;
      notes.aside("העצרת גדלה מאוד מהר. מציבים מספרים טבעיים אחד אחרי השני עד שהסימן מתחלף", rows(allowed.slice(Math.max(0, mid - 4), mid + 2)));
    }
    // the runs of whole numbers that fit
    const runs: [number, number][] = [];
    for (const n of truth) { const last = runs[runs.length - 1]; if (last && last[1] === n - 1) last[1] = n; else runs.push([n, n]); }
    const answer = runs.length ? runs.map(([a, b]) => (a === b ? `${v}=${a}` : b === high && !bounded ? `${v}\\ge ${a}` : `${a}\\le ${v}\\le ${b}`)).join("\\ \\lor\\ ") : "אין פתרון";
    if (!runs.length) notes.tell("**אין פתרון במספרים טבעיים.**");
    else notes.say(`התשובה, כש-$${v}$ מספר שלם`, answer);
    // a polynomial may turn again after the last value that was tried
    const far = [200, 500, 2000, 1e4, 1e6].map((n) => (shape && powers.length === 1 ? shape.pieces.map((side) => side.reduce((s, p) => s + at(p.rest, v, n), 0)) : null)).filter((x): x is number[] => !!x);
    const end = !bounded && truth.includes(high);
    return { steps: notes.steps, answer, verified: bounded || far.every(([a, b]) => HOLDS[sign](a, b) === end) };
  }
}
