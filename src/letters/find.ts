import { simplify } from "../analysis/simplify";
import type { GraphSeed } from "../graph/seed";
import { bin, derive, evaluate, neg, num, substitute, toLatex, type Env, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { guessLimit } from "../investigate/numeric";
import { COLORS, type Skeleton } from "../probability/shapes";
import { isLong, Notes, NoWay, tex, type Solved } from "../steps/common";
import { conditions, satisfied } from "../steps/equation";
import { degreeIn } from "../steps/ring";
import { written } from "../steps/radical";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import { namesIn, niceSamples, readConditions, typed } from "./cases";
import { plainText } from "./plain";
import { derivativeSteps, writeEnv } from "./study";
import { eliminate, putAll, valuesOf, type Equation, type Found } from "./system";
import { byPower, ONE, World, type Frac } from "./world";

/** What is given about the graph. Finding the letters from it is the first part of most Bagrut questions. */
export type DatumKind = "point" | "extremum" | "slope" | "tangent" | "inflection" | "vertical" | "horizontal" | "relation";
export interface Datum { kind: DatumKind; x: string; y: string; line: string }
export const DATA: readonly (readonly [DatumKind, string])[] = [
  ["point", "עובר בנקודה"],
  ["extremum", "נקודת קיצון"],
  ["slope", "שיפוע המשיק"],
  ["tangent", "משוואת המשיק"],
  ["inflection", "נקודת פיתול"],
  ["vertical", "אסימפטוטה אנכית"],
  ["horizontal", "אסימפטוטה אופקית"],
  ["relation", "קשר בין הפרמטרים"],
];
export interface FoundFunction extends Solved {
  question: string;
  /** The function after the letters were found, one for every solution. */
  functions: { latex: string; values: string }[];
  sketch: Skeleton[];
  seed: GraphSeed;
}

const WAVES = new Set(["sin", "cos", "tan", "cot"]);
/** sin(π/6) becomes 1/2. An angle with a letter can't be solved here. */
function settled(e: Expr): Expr {
  if (e.t === "neg") return neg(settled(e.a));
  if (e.t === "bin") return bin(e.op, settled(e.a), settled(e.b));
  if (e.t !== "call") return e;
  const args = e.args.map(settled);
  if (!WAVES.has(e.fn)) return { ...e, args };
  if (namesIn(args[0]).length) throw new NoWay("הפרמטר נמצא בתוך הפונקציה הטריגונומטרית. כאן אפשר למצוא רק פרמטרים שמחוץ לה");
  const value = evaluate({ ...e, args }, {});
  const w = Number.isFinite(value) ? written(value) : null;
  if (!w?.exact) throw new NoWay(`$${tex({ ...e, args })}$ הוא לא ערך מוכר. צריך $x$ של זווית מוכרת, כמו $\\frac{\\pi}{6}$`);
  return w.expr;
}

export function findLetters(latex: string, data: readonly Datum[], assumptions: string): FoundFunction {
  const { expr: f, v, name, parameters, trig } = readFunction(latex);
  const letters = [...parameters].sort();
  if (!letters.length) throw new NoWay("אין בפונקציה פרמטרים. כדי למצוא פרמטר כותבים אותו באות, למשל f(x)=ax²+b");
  const assumed = readConditions(assumptions);
  const holds = (env: Env) => assumed.every((c) => c.holds(env));
  const W = new World(v, letters);
  const y = name === "y";
  const head = y ? "y" : `${name}(${v})`;
  const mark = (n: number) => (y ? `y${"'".repeat(n)}` : `${name}${"'".repeat(n)}`);
  const F = trig ? null : W.read(f);
  const slopes: Expr[] = [f];
  const fracs: (Frac | null)[] = [F];
  for (const k of [1, 2]) {
    const d = F ? W.derive(fracs[k - 1]!) : null;
    fracs.push(d);
    slopes.push(d ? W.write(d) : simplify(derive(slopes[k - 1], v), Object.fromEntries([...letters, v].map((l) => [l, 1.3]))));
  }
  const notes = new Notes();
  const equations: Equation[] = [];
  const told: string[] = [];
  const given: string[] = [];
  const points: { x: Expr; y: Expr }[] = [];
  const checks: ((g: (x: number) => number, env: Env) => string | null)[] = [];
  let kinds: string[] = [];

  /** f, f′ or f″ at a point. */
  const at = (k: number, x0: Expr): Frac => {
    if (F) return W.put(fracs[k]!, 0, W.read(x0));
    return W.read(settled(substitute(slopes[k], v, x0)));
  };
  const own = (e: Expr) => { const other = namesIn(e).find((n) => !letters.includes(n)); if (other) throw new NoWay(`האות ${other} לא נמצאת בפונקציה`); return e; };
  const read = (raw: string, what: string) => own(typed(raw, what));
  const add = (k: number, x0: Expr, to: Expr, why: string) => {
    const value = at(k, x0);
    equations.push({ value: W.sub(value, W.read(to)), name: `משוואה (${equations.length + 1})` });
    notes.aside(`${why}. זו משוואה (${equations.length})`, `${mark(k)}\\left(${tex(x0)}\\right)=${tex(to)}\\ \\Rightarrow\\ ${W.tex(value)}=${tex(to)}`);
  };
  const needed = Math.max(0, ...data.map((d) => (d.kind === "inflection" ? 2 : d.kind === "extremum" || d.kind === "slope" || d.kind === "tangent" ? 1 : 0)));
  if (needed) {
    if (F) derivativeSteps(W, f, y ? "y'" : `${name}'(${v})`, notes);
    notes.aside("הנגזרת", `${y ? "y'" : `${name}'(${v})`}=${tex(slopes[1])}`);
    if (needed > 1) notes.aside("הנגזרת השנייה", `${y ? "y''" : `${name}''(${v})`}=${tex(slopes[2])}`);
  }
  for (const d of data) {
    const x0 = d.kind === "relation" || d.kind === "horizontal" || d.kind === "tangent" && !d.x.trim() ? num(0) : read(d.x, "הערך של x");
    const y0 = d.y.trim() ? read(d.y, "הערך של y") : null;
    const here = (env: Env) => evaluate(x0, env);
    switch (d.kind) {
      case "point": {
        if (!y0) throw new NoWay("בנקודה צריך לכתוב גם את $y$");
        given.push(`הגרף עובר בנקודה $\\left(${tex(x0)},\\ ${tex(y0)}\\right)$`);
        add(0, x0, y0, "הנקודה על הגרף, ולכן היא מקיימת את הפונקציה");
        points.push({ x: x0, y: y0 });
        break;
      }
      case "extremum":
      case "inflection": {
        const flat = d.kind === "extremum";
        const what = flat ? "נקודת קיצון" : "נקודת פיתול";
        given.push(y0 ? `לפונקציה יש ${what} ב-$\\left(${tex(x0)},\\ ${tex(y0)}\\right)$` : `לפונקציה יש ${what} ב-$${v}=${tex(x0)}$`);
        add(flat ? 1 : 2, x0, num(0), flat ? "בנקודת קיצון הנגזרת מתאפסת" : "בנקודת פיתול הנגזרת השנייה מתאפסת");
        if (y0) { add(0, x0, y0, "הנקודה על הגרף"); points.push({ x: x0, y: y0 }); }
        checks.push((g, env) => {
          const x = here(env);
          const h = 1e-3 * (1 + Math.abs(x));
          if (flat) {
            const [a, b] = [g(x - h) - g(x), g(x + h) - g(x)];
            if (!(a * b > 0)) return `ב-$${v}=${tex(x0)}$ הנגזרת מתאפסת אבל לא מחליפה סימן`;
            kinds.push(`ב-$${v}=${tex(x0)}$ יש ${a < 0 ? "מקסימום" : "מינימום"}`);
            return null;
          }
          const bend = (t: number) => evaluate(slopes[2], { ...env, [v]: t });
          return bend(x - h) * bend(x + h) < 0 ? null : `ב-$${v}=${tex(x0)}$ הנגזרת השנייה מתאפסת אבל לא מחליפה סימן`;
        });
        break;
      }
      case "slope": {
        if (!y0) throw new NoWay("צריך לכתוב את השיפוע");
        given.push(`שיפוע המשיק לגרף ב-$${v}=${tex(x0)}$ הוא $${tex(y0)}$`);
        add(1, x0, y0, "שיפוע המשיק הוא ערך הנגזרת");
        break;
      }
      case "tangent": {
        const line = typed(d.line.replace(/^\s*y\s*=/, ""), "משוואת המשיק");
        const L = new World(v, letters);
        const l = L.read(line);
        const m = L.derive(l);
        if (L.usesF(m, 0)) throw new NoWay("המשיק צריך להיות ישר, למשל y=3x-1");
        given.push(`הישר $y=${tex(line)}$ משיק לגרף ב-$${v}=${tex(x0)}$`);
        add(0, x0, own(L.write(L.put(l, 0, L.read(x0)))), "נקודת ההשקה נמצאת על המשיק ועל הגרף");
        add(1, x0, own(L.write(m)), "שיפוע המשיק הוא ערך הנגזרת");
        break;
      }
      case "vertical": {
        given.push(`לפונקציה יש אסימפטוטה אנכית $${v}=${tex(x0)}$`);
        if (!F) throw new NoWay("אסימפטוטה של פונקציה טריגונומטרית לא נתמכת כאן");
        const logs = conditions(f).filter((c) => c.rel === ">").map((c) => W.read(c.e)).filter((c) => W.usesF(c, 0));
        const low = W.uses(F.d, 0) ? { n: F.d, d: ONE } : logs[0];
        if (!low) throw new NoWay("לפונקציה הזו אין אסימפטוטה אנכית: אין לה מכנה או לוגריתם");
        const value = W.put(low, 0, W.read(x0));
        equations.push({ value, name: `משוואה (${equations.length + 1})` });
        notes.aside(`${W.uses(F.d, 0) ? "באסימפטוטה אנכית המכנה מתאפס" : "באסימפטוטה אנכית מה שבתוך הלוגריתם מתאפס"}. זו משוואה (${equations.length})`, `${W.tex(low)}=0\\ \\Rightarrow\\ ${W.tex(value)}=0`);
        checks.push((g, env) => ([-1, 1] as const).some((s) => { const n = guessLimit(g, here(env), s); return n !== null && !Number.isFinite(n); }) ? null : `ב-$${v}=${tex(x0)}$ גם המונה מתאפס, ויש שם חור ולא אסימפטוטה`);
        break;
      }
      case "horizontal": {
        if (!y0) throw new NoWay("צריך לכתוב את $y$ של האסימפטוטה");
        given.push(`לפונקציה יש אסימפטוטה אופקית $y=${tex(y0)}$`);
        if (!F || [F.n, F.d].some((r) => [...Array(24).keys()].some((s) => s > 4 && W.uses(r, s) && W.depends(s, 0) && degreeIn(r, s) > 0)) || !W.uses(F.d, 0)) throw new NoWay("אסימפטוטה אופקית נתונה נתמכת רק בפונקציה רציונלית: פולינום חלקי פולינום");
        const [p, q] = [degreeIn(F.n, 0), degreeIn(F.d, 0)];
        const top = byPower(F.n, 0);
        const value = p < q ? W.zero : W.div({ n: top[q], d: ONE }, { n: byPower(F.d, 0)[q], d: ONE });
        if (p > q) for (let k = q + 1; k <= p; k++) if (top[k].size) { equations.push({ value: { n: top[k], d: ONE }, name: `משוואה (${equations.length + 1})` }); notes.aside(`כדי שתהיה אסימפטוטה אופקית, חזקת המונה לא יכולה להיות גדולה מחזקת המכנה. זו משוואה (${equations.length})`, `${W.tex({ n: top[k], d: ONE })}=0`); }
        equations.push({ value: W.sub(value, W.read(y0)), name: `משוואה (${equations.length + 1})` });
        notes.aside(`האסימפטוטה האופקית היא יחס המקדמים של החזקה הגבוהה. זו משוואה (${equations.length})`, `${W.tex(value)}=${tex(y0)}`);
        checks.push((g, env) => ([-1, 1] as const).some((s) => { const n = g(s * 1e7); return Math.abs(n - evaluate(y0, env)) < 1e-3 * (1 + Math.abs(n)); }) ? null : "הגבול באינסוף לא מתאים לאסימפטוטה");
        break;
      }
      case "relation": {
        const sides = d.line.split("=");
        if (sides.length !== 2) throw new NoWay("קשר בין הפרמטרים כותבים כשוויון, למשל a+b=5");
        const [l, r] = sides.map((s) => read(s, "הקשר בין הפרמטרים"));
        given.push(`$${tex(l)}=${tex(r)}$`);
        equations.push({ value: W.sub(W.read(l), W.read(r)), name: `משוואה (${equations.length + 1})` });
        notes.aside(`הקשר הנתון. זו משוואה (${equations.length})`, `${tex(l)}=${tex(r)}`);
      }
    }
  }
  if (!equations.length) throw new NoWay("צריך להוסיף לפחות נתון אחד");

  const solutions = eliminate(W, equations, letters.map((l) => W.slot(l)), notes);
  const conds = conditions(f);
  const good: { found: Found; env: Env; g: Expr; kinds: string[] }[] = [];
  let refused = "";
  for (const found of solutions) {
    const free = letters.filter((l) => !found.has(W.slot(l)));
    const values = letters.filter((l) => found.has(W.slot(l))).map((l) => `${l}=${W.tex(found.get(W.slot(l))!)}`).join(",\\ ");
    let why = "";
    let ok: Env | null = null;
    const seen: string[][] = [];
    for (const start of niceSamples(free).slice(0, 60)) {
      const env = valuesOf(W, found, letters, start);
      const g = (x: number) => (conds.every((c) => satisfied(c, evaluate(c.e, { ...env, [v]: x }))) ? evaluate(f, { ...env, [v]: x }) : NaN);
      if (!Object.values(env).every(Number.isFinite)) { why ||= "הערכים לא קיימים"; continue; }
      if (!holds(env)) { why ||= `לא מתאים לתנאי $${assumed.map((c) => c.latex).join(",\\ ")}$`; continue; }
      if (points.some((p) => !(Math.abs(g(evaluate(p.x, env)) - evaluate(p.y, env)) < 1e-6 * (1 + Math.abs(evaluate(p.y, env)))))) { why ||= "הנקודה לא בתחום ההגדרה של הפונקציה"; continue; }
      const some = [-2.71, -1.13, 0.37, 1.61, 3.19].map(g).filter(Number.isFinite);
      if (some.length > 1 && some.every((s) => Math.abs(s - some[0]) < 1e-9 * (1 + Math.abs(s)))) { why ||= "מתקבלת פונקציה קבועה"; continue; }
      kinds = [];
      const bad = checks.map((c) => c(g, env)).find(Boolean);
      if (bad) { why ||= bad; continue; }
      ok ??= env;
      seen.push(kinds);
      if (seen.length >= 6) break;
    }
    if (!ok) { refused = `הפתרון $${values}$ נפסל: ${why}.`; notes.tell(refused); continue; }
    const agreed = seen[0].filter((k) => seen.every((s) => s.includes(k)));
    good.push({ found, env: ok, g: tidied(found, ok, free), kinds: agreed });
  }
  if (!good.length) throw new NoWay(`אין ערכים של הפרמטרים שמתאימים לכל הנתונים. ${refused}`.trim());

  /** The function with the numbers in it, in the shape in which it was given. */
  function tidied(found: Found, env: Env, free: readonly string[]): Expr {
    const own = putAll(f, W, found, letters);
    if (free.length || !F) return F ? W.write(foundFrac(W, F, found)) : simplify(own, { ...env, [v]: 1.3 });
    const short = simplify(own, { ...env, [v]: 1.3 });
    const same = [-2.1, -0.4, 0.3, 1.7, 4.2].every((x) => { const [a, b] = [short, own].map((e) => evaluate(e, { ...env, [v]: x })); return Number.isNaN(a) === Number.isNaN(b) && !(Math.abs(a - b) > 1e-9 * (1 + Math.abs(b))); });
    return same && !isLong(tex(short)) && !tex(short).includes("\\cdot \\frac") ? short : W.write(foundFrac(W, F, found));
  }
  const functions = good.map((s) => ({
    values: letters.filter((l) => s.found.has(W.slot(l))).map((l) => `${l}=${W.tex(s.found.get(W.slot(l))!)}`).join(",\\ "),
    latex: `${head}=${tex(s.g)}`,
  }));
  good.forEach((s, i) => {
    notes.aside(good.length > 1 ? `פתרון ${i + 1}` : "הפרמטרים", functions[i].values);
    notes.aside("הפונקציה", functions[i].latex);
    if (s.kinds.length) notes.tell(`בדיקה: ${s.kinds.join(", ")}.`);
  });
  const free = letters.filter((l) => good.every((s) => !s.found.has(W.slot(l))));
  if (free.length) notes.tell(`${free.length > 1 ? "הפרמטרים" : "הפרמטר"} $${free.join(", ")}$ ${free.length > 1 ? "נשארו חופשיים" : "נשאר חופשי"}: הנתונים לא קובעים ${free.length > 1 ? "אותם" : "אותו"}.`);
  told.push(...given);

  const verified = good.every(({ env }) => equations.every((e) => Math.abs(W.at(e.value, env)) < 1e-6));
  const { env, g } = good[0];
  const value = (x: number) => { const full = { ...env, [v]: x }; return conds.every((c) => satisfied(c, evaluate(c.e, full))) ? evaluate(f, full) : NaN; };
  const shape: Sketch = {
    curves: [{ f: value, color: COLORS.sets[0] }],
    points: points.map((p) => ({ x: evaluate(p.x, env), y: evaluate(p.y, env), label: `(${plainText(p.x)}, ${plainText(p.y)})`, color: COLORS.sets[1] })),
  };
  shape.box = windowOf(shape);
  const inX = (e: Expr) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  const known = assumed.map((c) => c.latex).join(",\\ ");
  return {
    question: `נתונה הפונקציה $\\displaystyle ${head}=${tex(f)}$${known ? `, כאשר $${known}$` : ""}.\n${told.map((t) => `- ${t}.`).join("\n")}\nמצא את ${letters.length > 1 ? "הפרמטרים" : "הפרמטר"} $${letters.join(", ")}$.`,
    steps: notes.steps,
    answer: functions.map((s) => s.values).join("\\ \\lor\\ "),
    verified,
    ...(free.length ? { note: `בציור: $${writeEnv(Object.fromEntries(free.map((l) => [l, env[l]])))}$.` } : {}),
    functions,
    sketch: drawSketch(shape),
    seed: {
      expressions: [
        ...free.map((l) => ({ latex: `${l}=${env[l]}`, slider: { min: -5, max: 5, step: 0.1, caption: `הפרמטר ${l}` } })),
        { latex: `${/^[fgh]$/.test(name) ? `${name}\\left(x\\right)` : "y"}=${inX(g)}`, color: "#2d70b3" },
        ...points.map((p) => ({ latex: `\\left(${toLatex(p.x)},${toLatex(p.y)}\\right)`, color: "#c74440" })),
      ],
      bounds: shape.box,
    },
  };
}
const foundFrac = (W: World, F: Frac, found: Found): Frac => [...found].reduce((g, [slot, by]) => W.put(g, slot, by), F);
