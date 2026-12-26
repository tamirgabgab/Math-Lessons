import { fromPoly, hasVariable, toPoly } from "../analysis/poly";
import { nice, readNumber } from "../draw/nice";
import { bin, call, evaluate, num, parseExpr, substitute, variable, type Expr } from "../investigate/expr";
import type { Step } from "../linalg/answers";
import { Notes, NoWay, tex } from "../steps/common";
import { solveEquation } from "../steps/equation";
import { around, corners, linksOf } from "./links";
import { inner, nameOf, quadrilateral, readKey, side, type Given, type Key, type Shape } from "./shape";

/** Data with an unknown: AB = x, AC = x + 2, or AB + BC = 17. A theorem gives an equation, and then everything is numbers. */
export interface Lettered {
  v: string;
  /** What each part is, with the letter. */
  known: Map<Key, Expr>;
  /** The data as it was typed, for the question. */
  shown: string[];
  /** Conditions that are an equation by themselves: x + (x+2) + 7 = 20. */
  extra: { L: Expr; R: Expr; why: string }[];
  steps: Step[];
  /** The letter was given a value: x = 5 chooses one of two solutions. */
  value: number | null;
}

const NAMES = "JKLMNQTUVWXYZ";
const strip = (s: string) => s.replace(/∠|∢|\\sphericalangle|\\angle|°|\^\\circ|\^\{\\circ\}/g, "");
const expr = (s: string) => parseExpr(s.replace(/√\s*(\d+)/g, "sqrt($1)").replace(/√/g, "sqrt"));
const lettersIn = (e: Expr): string[] => [...new Set(e.t === "var" ? [e.name] : e.t === "neg" ? lettersIn(e.a) : e.t === "bin" ? [...lettersIn(e.a), ...lettersIn(e.b)] : e.t === "call" ? e.args.flatMap(lettersIn) : [])];

/** 17 − x and not −x + 17 */
export function linear(e: Expr, v: string): Expr {
  const p = toPoly(e, v);
  if (!p) return e;
  if (p.length === 2 && p[1] < 0 && p[0] > 0) return bin("-", fromPoly([p[0]], v), fromPoly([0, -p[1]], v));
  return fromPoly(p, v);
}

/** x = 5, and x ≈ 6.4949 */
export const letterIs = (v: string, latex: string) => `${v}${/\.\d{3}/.test(latex) ? "\\approx " : "="}${latex}`;

/** null when there is no letter and no sum, so it's not this kind of data. */
export function readLetter(raw: string, shape: Shape): Lettered | null {
  const parts = raw.split(/[,;\n]/).map((s) => strip(s).trim()).filter(Boolean);
  const known = new Map<Key, Expr>();
  const shown: string[] = [];
  const steps: Step[] = [];
  const names = new Map<string, Key>();
  const relations: { L: Expr; R: Expr; text: string }[] = [];
  let v = "";
  /** The letter is in one of the data, and not only in x = 5. */
  let used = false;
  let value: number | null = null;
  let any = false;
  const useLetter = (e: Expr) => {
    for (const l of lettersIn(e)) if (!names.has(l)) {
      if (v && v !== l) throw new NoWay(`יש בנתונים שתי אותיות, ${v} ו-${l}. הכלי פותר עם נעלם אחד`);
      v = l;
      any = used = true;
    }
  };
  /** Names of parts become letters of their own, so that the reader of expressions can read them. */
  const coded = (s: string): Expr => {
    const put = (k: Key) => {
      const own = [...names].find(([, key]) => key === k)?.[0] ?? NAMES[names.size];
      if (!own) throw new NoWay("יותר מדי חלקים בתנאי אחד");
      names.set(own, k);
      return `(${own})`;
    };
    const e = expr(s.replace(/P(?:_?\{?[A-D]{3,4}\}?)?|S_?\{?[A-D]{3,4}\}?|S(?![a-z])|R|[A-D]{1,3}/g, (t) => (t[0] === "P" ? `(${around(shape).map(put).join("+")})` : put(readKey(t, shape)))));
    useLetter(e);
    return e;
  };
  const isPart = (s: string) => /^(?:[A-D]{1,3}|S_?\{?[A-D]{0,4}\}?|R)$/.test(s.replace(/\s/g, ""));

  for (const part of parts) {
    const at = part.split("=").map((s) => s.trim());
    if (at.length < 2 || at.some((s) => !s)) throw new NoWay(`ב-"${part}" צריך סימן שוויון ומספר`);
    const last = at[at.length - 1];
    if (/^[a-z]$/.test(at[0]) && at.length === 2 && readNumber(last) !== null) {
      value = readNumber(last);
      v ||= at[0];
      continue;
    }
    if (at.slice(0, -1).every(isPart) && !/[A-D]|S|R|P/.test(last)) {
      let e: Expr;
      try { e = expr(last); } catch { throw new NoWay(`לא הצלחתי לקרוא את "${last}"`); }
      useLetter(e);
      for (const name of at.slice(0, -1)) {
        const key = readKey(name, shape);
        if (known.has(key)) throw new NoWay(`${name} מופיע פעמיים`);
        known.set(key, e);
        shown.push(`${nameOf(key)}=${key[0] === "a" && e.t === "bin" && /[+-]/.test(e.op) ? `\\left(${tex(e)}\\right)` : tex(e)}${key[0] === "a" ? "^{\\circ}" : ""}`);
      }
      continue;
    }
    any = true;
    let sides: Expr[];
    try { sides = at.map(coded); } catch (error) { if (error instanceof NoWay) throw error; throw new NoWay(`לא הצלחתי לקרוא את "${part}"`); }
    shown.push(part.replace(/[A-D]{3}(?![A-D])/g, (t) => nameOf(readKey(t, shape))).replace(/\*/g, "\\cdot "));
    for (let i = 1; i < sides.length; i++) relations.push({ L: sides[i - 1], R: sides[i], text: part });
  }
  if (!any && value === null) return null;

  const extra: Lettered["extra"] = [];
  const filled = (e: Expr): Expr => [...names].reduce((x, [n, k]) => (known.has(k) ? substitute(x, n, known.get(k)!) : x), e);
  const waiting = [...relations];
  for (let guard = 0; guard < 12 && waiting.length; guard++) {
    // the condition with the fewest parts that aren't known yet
    const list = waiting.map((rel) => { const [L, R] = [filled(rel.L), filled(rel.R)]; return { rel, L, R, free: lettersIn(bin("-", L, R)).filter((l) => names.has(l)) }; }).sort((a, b) => a.free.length - b.free.length);
    const { rel, L, R, free } = list[0];
    if (!free.length) {
      extra.push({ L, R, why: "התנאי הנתון" });
      waiting.splice(waiting.indexOf(rel), 1);
      continue;
    }
    if (free.length > 1) {
      if (used || free.length > 2) throw new NoWay(`בתנאי "${rel.text}" יש יותר מדי חלקים לא ידועים. אפשר לתת לאחד מהם את האות x`);
      v ||= "x";
      used = true;
      // AB = 2BC: BC is the letter
      const alone = L.t === "var" && names.has(L.name) ? L.name : R.t === "var" && names.has(R.name) ? R.name : null;
      const chosen = free.find((l) => l !== alone) ?? free[0];
      const key = names.get(chosen)!;
      known.set(key, variable(v));
      steps.push({ why: "מסמנים את הנעלם באות", latex: `${nameOf(key)}=${v}` });
      continue;
    }
    // one part, and the condition is linear in it
    const D = bin("-", L, R);
    const p = toPoly(substitute(D, v || "x", num(0)), free[0]);
    const q = toPoly(substitute(D, v || "x", num(1)), free[0]);
    if (!p || p.length !== 2 || !q || Math.abs(q[1] - p[1]) > 1e-12) throw new NoWay(`לא הצלחתי להשתמש בתנאי "${rel.text}"`);
    const key = names.get(free[0])!;
    const e = linear(bin("/", substitute(D, free[0], num(0)), num(-p[1])), v || "x");
    known.set(key, e);
    steps.push({ why: "מהתנאי הנתון", latex: `${nameOf(key)}=${tex(e)}` });
    waiting.splice(waiting.indexOf(rel), 1);
  }
  return { v: v || "x", known, shown, extra, steps, value };
}

/** What is known after the numbers alone, with the steps. */
export type Numbers = Map<Key, { v: number; steps: Step[]; from: Key[] }>;
interface Fact { e: Expr; steps: Step[]; from: Key[] }
interface Equation { L: Expr; R: Expr; steps: Step[]; from: Key[] }

const short = (s: string) => s.replace(/\d+\.\d{5,}/g, (t) => String(Number(Number(t).toFixed(4))));
const exactly = (v: number): Expr => {
  const n = nice(v);
  if (!n.exact) return num(v);
  try { return expr(n.text.replace("π", "*π")); } catch { return num(v); }
};
/** cos 60° is ½; another angle is written as a decimal. */
const wave = (fn: "sin" | "cos", degrees: number): Expr => {
  const x = Math[fn]((degrees * Math.PI) / 180);
  if (Math.abs(x) < 1e-12) return num(0);
  const known = [[1, num(1)], [0.5, bin("/", num(1), num(2))], [Math.SQRT2 / 2, bin("/", call("sqrt", num(2)), num(2))], [Math.sqrt(3) / 2, bin("/", call("sqrt", num(3)), num(2))]] as [number, Expr][];
  const hit = known.find(([y]) => Math.abs(Math.abs(x) - y) < 1e-12);
  return hit ? (x < 0 ? { t: "neg", a: hit[1] } : hit[1]) : num(x);
};
const sq = (e: Expr) => bin("^", e, num(2));
const times = (...list: Expr[]) => list.reduce((a, b) => bin("*", a, b));

/** The equations that the theorems give, the simplest ones first. */
function* equations(shape: Shape, facts: Map<Key, Fact>, sinesOnly: boolean): Generator<Equation> {
  const E = (k: Key) => facts.get(k)?.e;
  const with_ = (...keys: Key[]) => keys.every((k) => facts.has(k)) && keys.some((k) => hasVariable(E(k)!));
  const deg = (k: Key) => (facts.has(k) && !hasVariable(E(k)!) ? evaluate(E(k)!, {}) : null);
  const make = (L: Expr, R: Expr, why: string, latex: string, from: Key[]): Equation => ({ L, R, steps: [{ why, latex }], from });
  const { equal, sums, halves } = linksOf(shape);
  for (const [a, b, why] of equal) if (with_(a, b)) yield make(E(a)!, E(b)!, why, `${nameOf(a)}=${nameOf(b)}`, [a, b]);
  for (const [a, b, whole, why] of sums) {
    if (typeof whole === "number" ? with_(a, b) : with_(a, b, whole)) yield make(bin("+", E(a)!, E(b)!), typeof whole === "number" ? num(whole) : E(whole)!, why, `${nameOf(a)}+${nameOf(b)}=${typeof whole === "number" ? `${whole}^{\\circ}` : nameOf(whole)}`, typeof whole === "number" ? [a, b] : [a, b, whole]);
  }
  for (const [half, whole, why] of halves) if (with_(half, whole)) yield make(E(whole)!, times(num(2), E(half)!), why, `${nameOf(whole)}=2\\cdot ${nameOf(half)}`, [half, whole]);
  const all = corners(shape);
  for (let i = 0; i < all.length; i += 3) {
    const [a, b, c] = all.slice(i, i + 3).map((x) => x.angle);
    if (with_(a, b, c)) yield make(bin("+", bin("+", E(a)!, E(b)!), E(c)!), num(180), `סכום הזוויות במשולש $${all[i].t}$`, `${nameOf(a)}+${nameOf(b)}+${nameOf(c)}=180^{\\circ}`, [a, b, c]);
  }
  const [ab, ac, ad, bd, dc, bc, cd] = [side("A", "B"), side("A", "C"), side("A", "D"), side("B", "D"), side("C", "D"), side("B", "C"), side("C", "D")];
  if (shape === "bisector" && with_(bd, dc, ab, ac)) yield make(times(E(bd)!, E(ac)!), times(E(dc)!, E(ab)!), "משפט חוצה הזווית", "\\frac{BD}{DC}=\\frac{AB}{AC}\\ \\Rightarrow\\ BD\\cdot AC=DC\\cdot AB", [bd, dc, ab, ac]);
  if (inner(shape) && with_(bd, dc, "S:ABD", "S:ACD")) yield make(times(E(bd)!, E("S:ACD")!), times(E(dc)!, E("S:ABD")!), "לשני המשולשים אותו גובה מ-$A$, ולכן יחס השטחים הוא יחס הבסיסים", "\\frac{BD}{DC}=\\frac{S_{ABD}}{S_{ACD}}", [bd, dc, "S:ABD", "S:ACD"]);
  if (shape === "trapezoid" || shape === "isosceles") for (const [leg, g] of [[ad, "a:BAD"], [bc, "a:ABC"]] as [Key, Key][]) {
    const d = deg(g);
    if (d !== null && with_("S:ABCD", ab, cd, leg)) yield make(bin("/", times(bin("+", E(ab)!, E(cd)!), E(leg)!, wave("sin", d)), num(2)), E("S:ABCD")!, `שטח טרפז, כשהגובה הוא $${nameOf(leg)}\\cdot\\sin ${nameOf(g)}$`, `S_{ABCD}=\\frac{\\left(AB+CD\\right)\\cdot ${nameOf(leg)}\\cdot\\sin ${nameOf(g)}}{2}`, ["S:ABCD", ab, cd, leg, g]);
  }
  if (shape === "median" && with_(ab, ac, ad, bd) && !sinesOnly) yield make(bin("+", sq(E(ab)!), sq(E(ac)!)), bin("+", times(num(2), sq(E(ad)!)), times(num(2), sq(E(bd)!))), "משפט הקוסינוסים בשני המשולשים. $\\cos\\sphericalangle ADC=-\\cos\\sphericalangle ADB$, ולכן בחיבור הקוסינוס מצטמצם", "AB^2+AC^2=2AD^2+2BD^2", [ab, ac, ad, bd]);
  if (shape === "parallelogram" && with_(ab, bc, ac, bd) && !sinesOnly) yield make(bin("+", sq(E(ac)!), sq(E(bd)!)), bin("+", times(num(2), sq(E(ab)!)), times(num(2), sq(E(bc)!))), "משפט הקוסינוסים במשולשים $ABC$ ו-$ABD$. הזוויות $A$ ו-$B$ משלימות ל-$180^{\\circ}$, ולכן בחיבור הקוסינוס מצטמצם", "AC^2+BD^2=2AB^2+2BC^2", [ab, bc, ac, bd]);
  if (shape === "altitude" && with_("S:ABC", ad, bc)) yield make(bin("/", times(E(bc)!, E(ad)!), num(2)), E("S:ABC")!, "שטח המשולש: חצי מכפלת הצלע בגובה", "S_{ABC}=\\frac{BC\\cdot AD}{2}", ["S:ABC", ad, bc]);

  for (const c of all) {
    const S = `S:${c.t}`;
    const g = deg(c.angle);
    const [p, q] = c.beside;
    if (g !== null && with_(S, p, q)) yield make(times(bin("/", num(1), num(2)), E(p)!, E(q)!, wave("sin", g)), E(S)!, `שטח המשולש $${c.t}$: חצי מכפלת שתי צלעות בסינוס הזווית שביניהן`, `${nameOf(S)}=\\frac{1}{2}\\cdot ${nameOf(p)}\\cdot ${nameOf(q)}\\cdot\\sin ${nameOf(c.angle)}`, [S, p, q, c.angle]);
  }
  for (let i = 0; i < all.length; i += 3) for (const [x, y] of [[0, 1], [0, 2], [1, 2]]) {
    const [a, b] = [all[i + x], all[i + y]];
    const [g, h] = [deg(a.angle), deg(b.angle)];
    if (g !== null && h !== null && with_(a.front, b.front)) yield make(times(E(a.front)!, wave("sin", h)), times(E(b.front)!, wave("sin", g)), `משפט הסינוסים במשולש $${a.t}$`, `\\frac{${nameOf(a.front)}}{\\sin ${nameOf(a.angle)}}=\\frac{${nameOf(b.front)}}{\\sin ${nameOf(b.angle)}}`, [a.front, b.front, a.angle, b.angle]);
  }
  const law = (c: (typeof all)[number]) => {
    const g = deg(c.angle);
    const [p, q] = c.beside;
    if (g === null || !facts.has(p) || !facts.has(q) || (sinesOnly && Math.abs(g - 90) > 1e-9)) return null;
    const right = Math.abs(g - 90) < 1e-9;
    const squares = bin("+", sq(E(p)!), sq(E(q)!));
    const cos = wave("cos", g);
    const e = right ? squares : cos.t === "neg" ? bin("+", squares, times(num(2), E(p)!, E(q)!, cos.a)) : cos.t === "num" && cos.v < 0 ? bin("+", squares, times(num(2), E(p)!, E(q)!, num(-cos.v))) : bin("-", squares, times(num(2), E(p)!, E(q)!, cos));
    return { e, right, keys: [p, q, c.angle], latex: `${nameOf(p)}^2+${nameOf(q)}^2${right ? "" : `-2\\cdot ${nameOf(p)}\\cdot ${nameOf(q)}\\cdot\\cos ${nameOf(c.angle)}`}` };
  };
  for (const right of [true, false]) for (const c of all) {
    const l = law(c);
    if (l && l.right === right && with_(c.front, ...c.beside)) yield make(sq(E(c.front)!), l.e, right ? `משפט פיתגורס במשולש $${c.t}$` : `משפט הקוסינוסים במשולש $${c.t}$`, `${nameOf(c.front)}^2=${l.latex}`, [c.front, ...l.keys]);
  }
  // a common side, in two ways
  for (const c of all) for (const d of all) {
    if (c.front !== d.front || c.t >= d.t || facts.has(c.front)) continue;
    const [x, y] = [law(c), law(d)];
    if (x && y && with_(...x.keys, ...y.keys)) yield make(x.e, y.e, `הצלע $${nameOf(c.front)}$ משותפת לשני המשולשים. כותבים את $${nameOf(c.front)}^2$ בשתי דרכים, במשולש $${c.t}$ ובמשולש $${d.t}$`, `${x.latex}=${y.latex}`, [...x.keys, ...y.keys]);
  }
  // the parallel to a leg: a triangle whose sides are the legs and the difference of the bases
  if (quadrilateral(shape) && shape === "isosceles" && with_(ab, cd, ad)) {
    const g = deg("a:BAD");
    if (g !== null) yield make(bin("-", E(ab)!, E(cd)!), times(num(2), E(ad)!, wave("cos", g)), "מורידים גבהים מ-$C$ ומ-$D$: ההפרש בין הבסיסים הוא פעמיים ההיטל של השוק", "AB-CD=2\\cdot AD\\cdot\\cos\\sphericalangle BAD", [ab, cd, ad, "a:BAD"]);
  }
}

/** Parts that follow from the others in one step: BC = BD + DC, and the angles. */
function close(shape: Shape, facts: Map<Key, Fact>, v: string) {
  const { equal, sums, halves } = linksOf(shape);
  const all = corners(shape);
  const add = (k: Key, e: Expr, from: Key[], why: string, how: string) => {
    if (facts.has(k)) return false;
    const out = linear(e, v);
    facts.set(k, { e: out, from, steps: [{ why, latex: `${nameOf(k)}=${how}=${tex(out)}`.replace(/=([^=]*)=\1$/, "=$1") }] });
    return true;
  };
  const E = (k: Key) => facts.get(k)?.e;
  const T = (k: Key) => { const s = tex(E(k)!); return /[+-]/.test(s) ? `\\left(${s}\\right)` : s; };
  for (let changed = true; changed;) {
    changed = false;
    for (const [a, b, why] of equal) for (const [x, y] of [[a, b], [b, a]]) if (E(x)) changed = add(y, E(x)!, [x], why, nameOf(x)) || changed;
    for (const [half, whole, why] of halves) {
      if (E(half)) changed = add(whole, times(num(2), E(half)!), [half], why, `2\\cdot ${T(half)}`) || changed;
      if (E(whole)) changed = add(half, bin("/", E(whole)!, num(2)), [whole], why, `\\frac{${tex(E(whole)!)}}{2}`) || changed;
    }
    for (const [a, b, whole, why] of sums) {
      const w = typeof whole === "number" ? num(whole) : E(whole);
      const [W, from] = typeof whole === "number" ? [`${whole}^{\\circ}`, []] : [w ? T(whole) : "", [whole]];
      if (w && E(a)) changed = add(b, bin("-", w, E(a)!), [a, ...from], why, `${W}-${T(a)}`) || changed;
      if (w && E(b)) changed = add(a, bin("-", w, E(b)!), [b, ...from], why, `${W}-${T(b)}`) || changed;
      if (typeof whole !== "number" && E(a) && E(b)) changed = add(whole, bin("+", E(a)!, E(b)!), [a, b], why, `${T(a)}+${T(b)}`) || changed;
    }
    for (let i = 0; i < all.length; i += 3) {
      const three = all.slice(i, i + 3).map((c) => c.angle);
      const free = three.filter((k) => !E(k));
      if (free.length !== 1) continue;
      const [a, b] = three.filter((k) => E(k));
      changed = add(free[0], bin("-", num(180), bin("+", E(a)!, E(b)!)), [a, b], `סכום הזוויות במשולש $${all[i].t}$`, `180^{\\circ}-${T(a)}-${T(b)}`) || changed;
    }
  }
}

export interface Unknown {
  steps: Step[];
  /** The values of the letter that fit the lengths, and the data with each of them. */
  options: { value: number; latex: string; givens: Given[] }[];
}

/** Finds the letter. `fits` says whether there is a shape with the numbers. */
export function findLetter(data: Lettered, shape: Shape, numbers: Numbers, sinesOnly: boolean, fits: (givens: Given[]) => boolean): Unknown {
  const { v, known } = data;
  const facts = new Map<Key, Fact>([...known].map(([k, e]) => [k, { e, steps: [], from: [] }]));
  const givens = (x: number): Given[] => [...known].map(([key, e]) => ({ key, value: evaluate(e, { [v]: x }) }));
  const positive = (x: number) => givens(x).every((g) => g.value > 1e-9 && (g.key[0] !== "a" || g.value < 180 - 1e-9));
  const letters = [...known.values()].some((e) => hasVariable(e)) || data.extra.length > 0;
  const chosen = (x: number): Unknown => ({ steps: data.steps, options: positive(x) && fits(givens(x)) ? [{ value: x, latex: nice(x).latex, givens: givens(x) }] : [] });
  if (!letters) return { steps: data.steps, options: [{ value: NaN, latex: "", givens: givens(0) }] };
  close(shape, facts, v);
  // an area that was calculated from the sides adds nothing, and makes the equations longer
  const areas = [...known.keys()].some((k) => k[0] === "S");
  for (const [k, f] of numbers) if (!facts.has(k) && (areas || k[0] !== "S")) facts.set(k, { e: exactly(f.v), steps: f.steps, from: f.from });
  close(shape, facts, v);

  const list: Iterable<Equation> = (function* () {
    for (const x of data.extra) yield { L: x.L, R: x.R, steps: [], from: [] };
    yield* equations(shape, facts, sinesOnly);
  })();
  let impossible = false;
  let best: { ask: Unknown; cost: number } | null = null;
  for (const eq of list) {
    if (!hasVariable(bin("-", eq.L, eq.R))) continue;
    let solved;
    try { solved = solveEquation(eq.L, eq.R, v); } catch (error) { if (error instanceof NoWay) continue; throw error; }
    if (!solved.solutions || (!solved.solutions.length && !solved.verified)) continue;
    // an equation that is always true says nothing about the letter
    if (/mathbb/.test(solved.answer)) continue;
    const notes = new Notes();
    // a value that was given chooses one of the solutions
    const all = solved.solutions.map((s) => s[v]);
    const near = data.value === null ? [] : all.filter((r) => Math.abs(r.value - data.value!) < 2e-3);
    if (data.value !== null && !near.length) continue;
    const roots = near.length ? near : all;
    const good: Unknown["options"] = [];
    for (const { expr: e, value } of roots) {
      const latex = tex(e);
      const bad = givens(value).find((g) => !(g.value > 1e-9) || (g.key[0] === "a" && g.value >= 180 - 1e-9));
      if (bad) notes.aside(bad.key[0] === "a" ? "זווית צריכה להיות בין $0^{\\circ}$ ל-$180^{\\circ}$, ולכן הפתרון נפסל" : "אורך הוא חיובי, ולכן הפתרון נפסל", `${letterIs(v, latex)}\\ \\Rightarrow\\ ${nameOf(bad.key)}${nice(bad.value).exact ? "=" : "\\approx "}${nice(bad.value).latex}`);
      else if (!fits(givens(value))) notes.aside("אין צורה עם המידות האלה, ולכן הפתרון נפסל", letterIs(v, latex));
      else good.push({ value, latex, givens: givens(value) });
    }
    if (!good.length) { impossible = true; continue; }
    const need = new Set<Key>();
    const mark = (k: Key) => { if (!need.has(k)) { need.add(k); facts.get(k)?.from.forEach(mark); } };
    eq.from.forEach(mark);
    const before = [...facts].filter(([k]) => need.has(k)).flatMap(([, f]) => f.steps);
    if (near.length && all.length > 1) notes.aside("לוקחים את הפתרון שנבחר בנתונים", letterIs(v, good[0].latex));
    const written = solved.steps.filter((s) => s.why !== "התשובה").map((s) => ({ ...s, ...(s.why ? { why: short(s.why) } : {}), ...(s.latex ? { latex: short(s.latex) } : {}) }));
    const option: Unknown = { steps: [...data.steps, ...before, ...eq.steps, ...written.map((s, i) => (i === 0 ? { ...s, why: eq.steps.length ? "מציבים ומקבלים משוואה" : "התנאי הנתון הוא משוואה" } : s)), ...notes.steps], options: good };
    // the shortest way, and one without decimals before the others
    const cost = option.steps.length + (option.steps.some((s) => /\.\d{3}/.test(s.latex ?? "")) ? 10 : 0);
    if (!best || cost < best.cost) best = { ask: option, cost };
  }
  if (best) return best.ask;
  if (data.value !== null) return chosen(data.value);
  throw new NoWay(impossible ? `אין צורה עם הנתונים האלה: לא נמצא ערך מתאים ל-${v}` : `לא נמצאה משוואה שממנה מוצאים את האות ${v}. אפשר להוסיף נתון, או לתת את כל האורכים ככפולות של אותה אות (3a, 5a)`);
}
