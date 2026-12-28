import { limitOf } from "../analysis/asymptotic";
import { total, hasVariable, toPoly } from "../analysis/poly";
import type { GraphSeed } from "../graph/seed";
import { bin, neg, num, substitute, toLatex, variable, type Expr } from "../investigate/expr";
import { checkLimit, guessLimit } from "../investigate/numeric";
import type { Step } from "../linalg/answers";
import { COLORS, type Skeleton } from "../probability/shapes";
import { at, close, Notes, NoWay, tex } from "../steps/common";
import { derivativeOf, solveDerivative, tidyDerivative } from "../steps/derivative";
import { conditions, domainStep, edges } from "../steps/equation";
import { solveLimit } from "../steps/limit";
import { sortRoots, writeSet, type Root } from "../steps/sets";
import { eq, plugged, pointTex, readFun, rootAt, valueAt, zerosOf, type Fun } from "./base";
import { drawSketch, windowOf, type Sketch } from "./sketch";

/** The whole investigation of a function, in the order and in the words that it's written on a board. */
export interface Section {
  id: "domain" | "symmetry" | "intercepts" | "asymptotes" | "derivative" | "extrema" | "monotonic" | "second" | "count" | "period" | "range";
  title: string;
  question: string;
  steps: Step[];
  verified: boolean;
}
export interface Study {
  fun: Fun;
  question: string;
  sections: Section[];
  sketch: Skeleton[];
  seed: GraphSeed;
  /** Everything that is marked on the drawing, with exact values. */
  points: { kind: "x" | "y" | "max" | "min" | "inflection"; x: Root; y: Root; edge?: boolean }[];
  verified: boolean;
}
type Kind = "max" | "min" | null;
interface Special { x: Root; y: Root | null; kind: Kind; edge: boolean }
export interface Span { lo: Root | null; hi: Root | null }

export const middle = (s: Span): number => (s.lo && s.hi ? (s.lo.value + s.hi.value) / 2 : s.lo ? s.lo.value + 1.37 : s.hi ? s.hi.value - 1.37 : 0.137);
const spread = (s: Span, n = 24): number[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 0.5) / n;
    return s.lo && s.hi ? s.lo.value + (s.hi.value - s.lo.value) * t : s.lo ? s.lo.value + t * 6 : s.hi ? s.hi.value - 6 + t * 6 : -6 + 12 * t;
  });
export const spanTex = (s: Span, v: string) => (s.lo && s.hi ? `${tex(s.lo.expr)}<${v}<${tex(s.hi.expr)}` : s.lo ? `${v}>${tex(s.lo.expr)}` : s.hi ? `${v}<${tex(s.hi.expr)}` : `${v}\\in\\mathbb{R}`);
const constantTop = (e: Expr): boolean => (e.t === "neg" ? constantTop(e.a) : e.t === "bin" && e.op === "/" && !hasVariable(e.a));
const samePlace = (a: Root, b: Root) => close(a.value, b.value);
const signOf = (y: number) => (!Number.isFinite(y) ? 0 : Math.abs(y) < 1e-11 ? 0 : Math.sign(y));

/** The parts of the line between the points; with a range, only what is inside it. */
export function spansOf(fun: Pick<Fun, "range">, points: readonly Root[]): Span[] {
  const all = sortRoots(points);
  const inner = all.slice(1).map((hi, i): Span => ({ lo: all[i], hi }));
  if (fun.range) return inner;
  if (!all.length) return [{ lo: null, hi: null }];
  return [{ lo: null, hi: all[0] }, ...inner, { lo: all[all.length - 1], hi: null }];
}

/** Rows of a table over the points and the parts between them. */
export function table(fun: Pick<Fun, "v" | "range" | "defined">, points: readonly Root[], rows: { head: string; at: (p: Root) => string; on: (s: Span) => string }[]): string {
  const all = sortRoots(points);
  const spans = spansOf(fun, all);
  const cells: (Root | Span)[] = [];
  spans.forEach((s, i) => {
    if (i === 0 && s.lo) cells.push(s.lo);
    cells.push(s);
    if (s.hi) cells.push(s.hi);
  });
  const isPoint = (c: Root | Span): c is Root => "value" in c;
  const outside = (c: Root | Span | undefined) => !!c && !isPoint(c) && !fun.defined(middle(c));
  if (cells.length > 2 && outside(cells[0])) cells.shift();
  if (cells.length > 2 && outside(cells[cells.length - 1])) cells.pop();
  const line = (head: string, f: (c: Root | Span) => string) => [head, ...cells.map(f)].join(" & ");
  const body = [line(fun.v, (c) => (isPoint(c) ? tex(c.expr) : "\\quad\\quad")), ...rows.map((r) => line(r.head, (c) => (isPoint(c) ? r.at(c) : r.on(c))))];
  return `\\begin{array}{|c|${"c|".repeat(cells.length)}} \\hline ${body.join(" \\\\ \\hline ")} \\\\ \\hline \\end{array}`;
}

export function study(latex: string, range: { from: string; to: string; closed: boolean } | null = null, second = true): Study {
  const fun = readFun(latex, range);
  const { f, v, name, head, value } = fun;
  const prime = (n: number) => (name === "y" ? `y${"'".repeat(n)}` : `${name}${"'".repeat(n)}(${v})`);
  const y = name === "y";
  const sections: Section[] = [];
  const add = (id: Section["id"], title: string, question: string, notes: Notes, verified: boolean) => {
    const steps = y ? notes.steps.map((s) => (s.latex ? { ...s, latex: s.latex.replace(/(y'+)\([a-z]\)/g, "$1") } : s)) : notes.steps;
    sections.push({ id, title, question, steps, verified });
  };
  const polynomial = toPoly(f, v);
  const plainSpan = (s: Span) => fun.defined(middle(s));
  const R = fun.range;
  const isEnd = (r: Root) => !!R && (samePlace(r, R.lo) || samePlace(r, R.hi));

  // ---------- the domain ----------
  {
    const notes = new Notes();
    const list = conditions(f);
    if (!list.length) notes.tell(R ? "הפונקציה מוגדרת לכל מספר, ולכן נשארים עם התחום הנתון." : `אין כאן מכנה, שורש או לוגריתם עם $${v}$, ולכן הפונקציה מוגדרת **לכל $${v}$**.`);
    else if (fun.trig) notes.aside("המכנה, או הקוסינוס שבתוך הטנגנס, לא יכול להתאפס", list.map((c) => `${tex(c.e)}${c.rel}0`).join(",\\quad "));
    else domainStep(f, v, notes);
    if (R) {
      const holes = fun.cuts.filter((c) => !isEnd(c));
      const sign = R.closed ? "\\le " : "<";
      notes.aside("בתחום הנתון", [`${tex(R.lo.expr)}${sign}${v}${sign}${tex(R.hi.expr)}`, ...holes.map((c) => `${v}\\ne ${tex(c.expr)}`)].join(",\\ "));
    }
    const samples = spansOf(fun, fun.cuts).flatMap((s) => spread(s));
    add("domain", "תחום הגדרה", "מצא את תחום ההגדרה של הפונקציה", notes, samples.every((x) => fun.defined(x) === Number.isFinite(value(x)) || !!R));
  }

  // ---------- even or odd ----------
  const tests = [0.31, 0.77, 1.19, 1.83, 2.41, 3.07].filter((x) => fun.defined(x) || fun.defined(-x));
  const parity = tests.length < 3 || !tests.every((x) => fun.defined(x) && fun.defined(-x)) ? null : tests.every((x) => close(value(x), value(-x))) ? "even" : tests.every((x) => close(value(x), -value(-x))) ? "odd" : null;
  if (parity) {
    const notes = new Notes();
    const mirrored = tex(substitute(f, v, neg(variable(v)))).replace(/\+-/g, "-");
    const at_ = y ? `y(-${v})` : `${name}(-${v})`;
    notes.say(`מציבים $-${v}$ במקום $${v}$`, `${at_}=${mirrored}${parity === "even" ? `=${head}` : `=-${head}`}`);
    notes.tell(parity === "even" ? "הפונקציה **זוגית**: הגרף סימטרי ביחס לציר $y$. מספיק לחקור את הצד החיובי." : "הפונקציה **אי־זוגית**: הגרף סימטרי ביחס לראשית.");
    add("symmetry", "סימטריה", "בדוק אם הפונקציה זוגית או אי־זוגית", notes, true);
  }

  // ---------- the axes ----------
  const crossings: Root[] = [];
  let yAxis: Root | null = null;
  {
    const notes = new Notes();
    const zero: Root = { expr: num(0), value: 0 };
    if (fun.defined(0) && Number.isFinite(value(0))) {
      yAxis = valueAt(f, v, zero);
      notes.aside(`חיתוך עם ציר $y$: מציבים $${v}=0$`, `${y ? "y(0)" : `${name}(0)`}${eq(yAxis)}\\ \\Rightarrow\\ ${pointTex(zero, yAxis)}`);
    } else notes.tell(`הפונקציה לא מוגדרת ב-$${v}=0$, ולכן אין חיתוך עם ציר $y$.`);
    let ok = true;
    notes.say("חיתוך עם ציר $x$: משווים את הפונקציה לאפס", `${tex(f)}=0`);
    try {
      const { roots, complete } = zerosOf(f, fun, notes);
      const good = roots.filter((r) => fun.defined(r.value));
      for (const r of roots.filter((x) => !fun.defined(x.value) && !isEnd(x))) notes.aside("לא בתחום ההגדרה, ולכן נפסל", `${v}=${tex(r.expr)}\\ \\times`);
      ok = complete;
      crossings.push(...good);
      if (good.length) notes.aside("הנקודות", good.map((r) => pointTex(r, zero)).join(",\\quad "));
      else notes.tell("אין חיתוך עם ציר $x$.");
    } catch (e) {
      if (!(e instanceof NoWay)) throw e;
      notes.tell(`${e.message}.`);
      ok = false;
    }
    add("intercepts", "חיתוך עם הצירים", "מצא את נקודות החיתוך של הגרף עם הצירים", notes, ok);
  }

  // ---------- asymptotes ----------
  const verticals: Root[] = [];
  const levels: Root[] = [];
  const holes: { x: Root; y: Root }[] = [];
  const slanted: { a: Root; b: Root; side: number }[] = [];
  /** What the function goes to beside a point, or far away. */
  const toward = (p: Root | null, side: 1 | -1): number | null => {
    const x = p ? p.value : side * Infinity;
    if (p && fun.defined(p.value) && Number.isFinite(value(p.value)) && !conditions(f).some((c) => Math.abs(at(c.e, v, p.value)) < 1e-12 && c.rel !== "\\ge ")) return value(p.value);
    let n: number | "none" | null = null;
    try {
      n = limitOf(f, v, { at: x, side });
    } catch {
      // numbers will do
    }
    if (n === "none") return null;
    return n ?? guessLimit(value, x, side);
  };
  {
    const notes = new Notes();
    let ok = true;
    if (polynomial) notes.tell("זה פולינום: הוא מוגדר לכל מספר ושואף לאינסוף בשני הצדדים, ולכן **אין אסימפטוטות**.");
    for (const c of fun.cuts) {
      if (isEnd(c) || (fun.defined(c.value) && Number.isFinite(value(c.value)))) continue;
      const h = 1e-4 * (1 + Math.abs(c.value));
      const sides = ([-1, 1] as const).filter((s) => fun.defined(c.value + s * h));
      const found = sides.map((s) => toward(c, s));
      if (found.some((n) => n === null)) {
        ok = false;
        notes.tell(`ההתנהגות ליד $${v}=${tex(c.expr)}$ לא הוכרעה, צריך לבדוק ידנית.`);
        continue;
      }
      ok &&= found.every((n, i) => checkLimit(value, c.value, sides[i], n!));
      const infinite = found.some((n) => !Number.isFinite(n));
      const lim = (n: number, s: 1 | -1) => `\\lim_{${v}\\to ${tex(c.expr)}^{${s > 0 ? "+" : "-"}}}${head}=${Number.isFinite(n) ? tex(rootAt(n).expr) : n > 0 ? "\\infty " : "-\\infty "}`;
      const [top, bottom] = f.t === "bin" && f.op === "/" ? [at(f.a, v, c.value), at(f.b, v, c.value)] : [NaN, NaN];
      const why = Math.abs(bottom) < 1e-9 && Math.abs(top) > 1e-9 ? `ב-$${v}=${tex(c.expr)}$ המכנה מתאפס והמונה לא` : Math.abs(bottom) < 1e-9 && Math.abs(top) < 1e-9 ? `ב-$${v}=${tex(c.expr)}$ גם המונה וגם המכנה מתאפסים, ולכן בודקים את הגבול` : `בודקים מה קורה ליד $${v}=${tex(c.expr)}$`;
      notes.aside(why, found.map((n, i) => lim(n!, sides[i])).join(",\\qquad "));
      if (infinite) {
        verticals.push(c);
        notes.aside("אסימפטוטה אנכית", `${v}=${tex(c.expr)}`);
      } else {
        const same = found.length === 1 || close(found[0]!, found[1]!);
        const h0 = rootAt(found[0]!);
        if (same) holes.push({ x: c, y: h0 });
        notes.tell(same ? `הגבול הוא מספר, ולכן **אין כאן אסימפטוטה**. יש חור בנקודה $${pointTex(c, h0)}$.` : "הגבולות משני הצדדים הם מספרים שונים, ולכן יש כאן קפיצה ולא אסימפטוטה.");
      }
    }
    if (!polynomial && !R) {
      const far = ([1, -1] as const).filter((s) => [30, 300, 3000].every((x) => fun.defined(s * x)));
      const found = far.map((s) => toward(null, s));
      far.forEach((s, i) => {
        const n = found[i];
        if (n === null) {
          ok = false;
          return;
        }
        // the same limit on the other side needs no second development
        if (i > 0 && n === found[0] && Number.isFinite(n)) {
          notes.aside("בצד השני מתקבל אותו גבול", `\\lim_{${v}\\to -\\infty}${head}=${tex(rootAt(n).expr)}`);
          return;
        }
        try {
          const lim = solveLimit({ f, v, to: s > 0 ? Infinity : -1, side: null });
          ok &&= lim.verified;
          notes.tell(`**כאשר $${v}\\to ${s > 0 ? "" : "-"}\\infty$:**`);
          notes.steps.push(...lim.steps);
        } catch {
          notes.aside(`כאשר $${v}\\to ${s > 0 ? "" : "-"}\\infty$`, `\\lim_{${v}\\to ${s > 0 ? "" : "-"}\\infty}${head}=${Number.isFinite(n) ? tex(rootAt(n).expr) : n > 0 ? "\\infty " : "-\\infty "}`);
        }
        ok &&= checkLimit(value, s * Infinity, s, n);
      });
      for (const n of new Set(found.filter((x): x is number => x !== null && Number.isFinite(x)))) if (!levels.some((l) => close(l.value, n))) levels.push(rootAt(n));
      if (levels.length) notes.aside("אסימפטוטה אופקית", levels.map((l) => `y=${tex(l.expr)}`).join(",\\quad "));
      else if (far.length) notes.tell("הפונקציה לא שואפת למספר, ולכן **אין אסימפטוטה אופקית**.");
      // y = ax + b
      if (!levels.length) for (const end of far) {
        const slope = safeLimit(bin("/", f, variable(v)), v, end);
        if (slope !== null && Number.isFinite(slope) && Math.abs(slope) > 1e-9) {
          const a = rootAt(slope);
          const b0 = safeLimit(bin("-", f, bin("*", a.expr, variable(v))), v, end);
          if (b0 !== null && Number.isFinite(b0)) {
            const b = rootAt(b0);
            if (slanted.some((s) => close(s.a.value, a.value) && close(s.b.value, b0))) {
              notes.tell(`כאשר $${v}\\to ${end > 0 ? "" : "-"}\\infty$ מתקבל אותו ישר.`);
              slanted.push({ a, b, side: end });
              continue;
            }
            slanted.push({ a, b, side: end });
            notes.aside("אסימפטוטה משופעת $y=ax+b$: השיפוע", `a=\\lim_{${v}\\to ${end > 0 ? "" : "-"}\\infty}\\frac{${head}}{${v}}=${tex(a.expr)}`);
            notes.aside("והמספר החופשי", `b=\\lim_{${v}\\to ${end > 0 ? "" : "-"}\\infty}\\left(${head}-a${v}\\right)=${tex(b.expr)}`);
            notes.aside("המשוואה", `y=${tex(total([a.value === 1 ? variable(v) : a.value === -1 ? neg(variable(v)) : a.expr.t === "neg" ? neg(bin("*", a.expr.a, variable(v))) : bin("*", a.expr, variable(v)), b.expr]))}`);
          }
        }
      }
    }
    if (!notes.steps.length) notes.tell(R ? "בתחום הנתון אין נקודות אי־הגדרה, ולכן **אין אסימפטוטות**." : "אין נקודה שהפונקציה שואפת בה לאינסוף, והתחום לא ממשיך לאינסוף. לכן **אין אסימפטוטות**.");
    add("asymptotes", "אסימפטוטות", R ? "מצא את האסימפטוטות האנכיות, אם יש" : "מצא את האסימפטוטות של הפונקציה המקבילות לצירים", notes, ok);
  }

  // ---------- the derivative ----------
  const d1 = tidyDerivative(derivativeOf(f, v), v);
  {
    const notes = new Notes();
    const d = solveDerivative(f, v, name);
    notes.steps.push(...d.steps);
    add("derivative", "הנגזרת", "גזור את הפונקציה", notes, d.verified);
  }

  // ---------- extrema ----------
  const slope = (x: number) => at(d1, v, x);
  const kinks = (fun.trig ? [] : (edges(conditions(d1), v) ?? [])).filter((r) => fun.defined(r.value) && !fun.cuts.some((c) => samePlace(c, r)));
  let critical: Root[] = [];
  const specials: Special[] = [];
  let monotone = true;
  {
    const notes = new Notes();
    notes.say("משווים את הנגזרת לאפס", `${tex(d1)}=0`);
    const { roots, complete } = constantTop(d1) ? { roots: [], complete: true } : zerosOf(d1, fun, notes);
    if (constantTop(d1)) notes.tell("המונה הוא מספר, ולכן השבר לא יכול להיות אפס.");
    critical = roots.filter((r) => fun.defined(r.value) && Number.isFinite(slope(r.value)) && !kinks.some((k) => samePlace(k, r)));
    for (const r of roots.filter((x) => !fun.defined(x.value) && !isEnd(x))) notes.aside("לא בתחום ההגדרה, ולכן נפסל", `${v}=${tex(r.expr)}\\ \\times`);
    if (!critical.length) notes.tell("הנגזרת **לא מתאפסת** בתחום ההגדרה.");
    if (kinks.length) notes.aside("כאן הפונקציה מוגדרת והנגזרת לא, ולכן גם זו נקודה חשודה", kinks.map((k) => `${v}=${tex(k.expr)}`).join(",\\ "));
    const points = sortRoots([...fun.cuts, ...critical, ...kinks]);
    const spans = spansOf(fun, points);
    monotone = spans.filter(plainSpan).every((s) => {
      const signs = new Set(spread(s).filter((x) => fun.defined(x)).map((x) => signOf(slope(x))).filter((x) => x));
      return signs.size <= 1;
    });
    const beside = (p: Root, side: 1 | -1) => {
      const s = spans.find((x) => (side > 0 ? x.lo : x.hi) && samePlace((side > 0 ? x.lo : x.hi)!, p));
      return s && plainSpan(s) ? signOf(slope(middle(s))) : 0;
    };
    for (const p of points) {
      if (!fun.defined(p.value) || !Number.isFinite(value(p.value))) continue;
      const [l, r] = [beside(p, -1), beside(p, 1)];
      const edge = !l || !r;
      const kind: Kind = edge ? (l ? (l > 0 ? "max" : "min") : r ? (r > 0 ? "min" : "max") : null) : l > 0 && r < 0 ? "max" : l < 0 && r > 0 ? "min" : null;
      specials.push({ x: p, y: valueAt(f, v, p), kind, edge });
    }
    const mark = (s: Span, up: string, down: string) => (!plainSpan(s) ? "\\times" : signOf(slope(middle(s))) > 0 ? up : signOf(slope(middle(s))) < 0 ? down : "0");
    const kindAt = (p: Root) => specials.find((s) => samePlace(s.x, p))?.kind;
    notes.aside("טבלה: מציבים בנגזרת מספר מכל תחום", table(fun, points, [
      { head: prime(1), at: (p) => (!fun.defined(p.value) ? "\\times" : critical.some((c) => samePlace(c, p)) ? "0" : " "), on: (s) => mark(s, "+", "-") },
      { head, at: (p) => (!fun.defined(p.value) ? "\\times" : kindAt(p) ? `\\${kindAt(p)}` : " "), on: (s) => mark(s, "\\nearrow", "\\searrow") },
    ]));
    const turning = specials.filter((s) => s.kind);
    if (turning.length) for (const s of turning) if (s.y) notes.aside(`מציבים בפונקציה כדי למצוא את $y$`, `${y ? `y\\left(${tex(s.x.expr)}\\right)` : `${name}\\left(${tex(s.x.expr)}\\right)`}=${shortened(plugged(f, v, s.x), s.y)}`);
    for (const s of specials.filter((x) => !x.kind && critical.some((c) => samePlace(c, x.x)))) notes.tell(`ב-$${v}=${tex(s.x.expr)}$ הנגזרת מתאפסת אבל לא מחליפה סימן, ולכן זו **לא נקודת קיצון**.`);
    const word = (s: Special) => `$${pointTex(s.x, s.y!)}$ ${s.kind === "max" ? "מקסימום" : "מינימום"}${s.edge ? " בקצה" : ""}`;
    if (turning.length) notes.tell(`**נקודות הקיצון:** ${turning.map(word).join(", ")}.`);
    else notes.tell("**אין נקודות קיצון.**");
    if (R?.closed && fun.cuts.every((c) => fun.defined(c.value)) && turning.length) {
      const [low, high] = [Math.min(...turning.map((s) => s.y!.value)), Math.max(...turning.map((s) => s.y!.value))];
      const [a, b] = [turning.find((s) => close(s.y!.value, low))!, turning.find((s) => close(s.y!.value, high))!];
      notes.aside("הקיצון המוחלט בקטע: משווים בין כל הערכים", `\\max=${tex(b.y!.expr)},\\qquad \\min=${tex(a.y!.expr)}`);
    }
    add("extrema", "נקודות קיצון", "מצא את נקודות הקיצון של הפונקציה וקבע את סוגן", notes, complete && monotone);
  }

  const joined = (points: readonly Root[], sign: (x: number) => number, want: number): Span[] => {
    const out: Span[] = [];
    for (const s of spansOf(fun, points)) {
      if (!plainSpan(s) || signOf(sign(middle(s))) !== want) continue;
      const last = out[out.length - 1];
      // a point where the derivative is zero for a moment doesn't stop the rise
      if (last?.hi && s.lo && last.hi === s.lo && fun.defined(s.lo.value)) last.hi = s.hi;
      else out.push({ ...s });
    }
    return out;
  };
  const allPoints = sortRoots([...fun.cuts, ...critical, ...kinks]);
  {
    const notes = new Notes();
    const write = (list: Span[]) => (list.length ? list.map((s) => spanTex(s, v)).join("\\ \\lor\\ ") : "\\varnothing");
    notes.aside(`הפונקציה עולה כאשר $${prime(1)}>0$`, `\\nearrow:\\quad ${write(joined(allPoints, slope, 1))}`);
    notes.aside(`הפונקציה יורדת כאשר $${prime(1)}<0$`, `\\searrow:\\quad ${write(joined(allPoints, slope, -1))}`);
    add("monotonic", "תחומי עלייה וירידה", "מצא את תחומי העלייה והירידה של הפונקציה", notes, monotone);
  }

  // ---------- the second derivative ----------
  const bends: { x: Root; y: Root }[] = [];
  if (second) {
    const notes = new Notes();
    try {
      const d2 = tidyDerivative(derivativeOf(d1, v), v);
      const bend = (x: number) => at(d2, v, x);
      const s2 = solveDerivative(d1, v, y ? "y'" : `${name}'`);
      s2.steps.shift();
      notes.steps.push(...s2.steps);
      let ok = s2.verified;
      const write = (list: Span[]) => (list.length ? list.map((s) => spanTex(s, v)).join("\\ \\lor\\ ") : "\\varnothing");
      let roots: Root[] = [];
      if (toPoly(d2, v)?.length === 1) notes.tell(signOf(bend(0.3)) ? "הנגזרת השנייה היא מספר קבוע ולא מתאפסת." : "הנגזרת השנייה היא אפס: הגרף ישר, ואין לו קעירות.");
      else {
        notes.say("משווים לאפס", `${tex(d2)}=0`);
        const flat = constantTop(d2);
        if (flat) notes.tell("המונה הוא מספר, ולכן השבר לא יכול להיות אפס.");
        const z = flat ? { roots: [], complete: true } : zerosOf(d2, fun, notes);
        ok &&= z.complete;
        for (const r of z.roots.filter((x) => !fun.defined(x.value) && !isEnd(x))) notes.aside("לא בתחום ההגדרה, ולכן נפסל", `${v}=${tex(r.expr)}\\ \\times`);
        roots = z.roots.filter((r) => fun.defined(r.value) && Number.isFinite(bend(r.value)));
        if (!roots.length) notes.tell("הנגזרת השנייה **לא מתאפסת** בתחום ההגדרה.");
      }
      const more = (fun.trig ? [] : (edges(conditions(d2), v) ?? [])).filter((r) => fun.defined(r.value) && !fun.cuts.some((c) => samePlace(c, r)));
      const points = sortRoots([...fun.cuts, ...roots, ...more]);
      const spans = spansOf(fun, points);
      ok &&= spans.filter(plainSpan).every((s) => new Set(spread(s).filter((x) => fun.defined(x)).map((x) => signOf(bend(x))).filter((x) => x)).size <= 1);
      const mark = (s: Span, up: string, down: string) => (!plainSpan(s) ? "\\times" : signOf(bend(middle(s))) > 0 ? up : signOf(bend(middle(s))) < 0 ? down : "0");
      if (points.some((p) => !isEnd(p))) notes.aside("טבלה: מציבים בנגזרת השנייה מספר מכל תחום", table(fun, points, [
        { head: prime(2), at: (p) => (!fun.defined(p.value) ? "\\times" : roots.some((c) => samePlace(c, p)) ? "0" : " "), on: (s) => mark(s, "+", "-") },
        { head, at: (p) => (fun.defined(p.value) ? " " : "\\times"), on: (s) => mark(s, "\\cup", "\\cap") },
      ]));
      for (const p of points) {
        if (!fun.defined(p.value) || isEnd(p)) continue;
        const [l, r] = [spans.find((s) => s.hi === p), spans.find((s) => s.lo === p)];
        // at a corner there is no tangent, so it isn't an inflection
        const h = 1e-5 * (1 + Math.abs(p.value));
        const corner = !Number.isFinite(slope(p.value)) && slope(p.value - h) * slope(p.value + h) < 0;
        if (!corner && l && r && plainSpan(l) && plainSpan(r) && signOf(bend(middle(l))) * signOf(bend(middle(r))) < 0) bends.push({ x: p, y: valueAt(f, v, p) });
      }
      notes.tell(bends.length ? `הסימן מתחלף, ולכן יש **נקודות פיתול**: ${bends.map((b) => `$${pointTex(b.x, b.y)}$`).join(", ")}.` : "**אין נקודות פיתול.**");
      notes.aside(`קעורה כלפי מעלה כאשר $${prime(2)}>0$`, `\\cup:\\quad ${write(joined(points, bend, 1))}`);
      notes.aside(`קעורה כלפי מטה כאשר $${prime(2)}<0$`, `\\cap:\\quad ${write(joined(points, bend, -1))}`);
      add("second", "פיתול וקעירות", "מצא את נקודות הפיתול ואת תחומי הקעירות של הפונקציה", notes, ok);
    } catch (e) {
      if (!(e instanceof NoWay)) throw e;
      notes.tell(`${e.message}.`);
      add("second", "פיתול וקעירות", "מצא את נקודות הפיתול ואת תחומי הקעירות של הפונקציה", notes, false);
    }
  }

  // ---------- how many times y = k meets the graph ----------
  const spans = spansOf(fun, allPoints).filter(plainSpan);
  const reach = spans.map((s) => [toward(s.lo, s.lo ? 1 : -1), toward(s.hi, s.hi ? -1 : 1)]);
  if (monotone && spans.length <= 9 && reach.every(([a, b]) => a !== null && b !== null)) {
    const notes = new Notes();
    const marks = sortRoots([...reach.flat().filter((n): n is number => Number.isFinite(n)).map((n) => specials.find((s) => s.y && close(s.y.value, n))?.y ?? rootAt(n))]).filter((r, i, all) => !i || !close(r.value, all[i - 1].value));
    const count = (k: number) => {
      const crossing = reach.filter(([a, b]) => k > Math.min(a!, b!) + 1e-9 && k < Math.max(a!, b!) - 1e-9).length;
      return crossing + specials.filter((s) => Math.abs(s.y!.value - k) < 1e-9 * (1 + Math.abs(k))).length;
    };
    const probe = marks.length ? [marks[0].value - 1, ...marks.slice(1).map((m, i) => (m.value + marks[i].value) / 2), marks[marks.length - 1].value + 1, ...marks.map((m) => m.value)] : [0];
    const counts = [...new Set(probe.map(count))].sort((a, b) => a - b);
    notes.tell(`הישר $y=k$ הוא ישר אופקי. מזיזים אותו למעלה ולמטה וסופרים כמה פעמים הוא חותך את הגרף. המספר משתנה רק בגבהים של נקודות הקיצון, של הקצוות ושל האסימפטוטות.`);
    const words = (n: number) => (n === 0 ? "אין פתרון" : n === 1 ? "פתרון אחד" : n === 2 ? "שני פתרונות" : `${n} פתרונות`);
    for (const n of counts) notes.aside(words(n), writeSet(marks, (k) => count(k) === n, "k"));
    notes.aside("הערכים שהפונקציה מקבלת", writeSet(marks, (k) => count(k) > 0, "y"));
    add("count", `מספר הפתרונות של ${y ? "y" : `${name}(${v})`} = k`, `לאילו ערכי $k$ יש למשוואה $${head}=k$ פתרון אחד, שניים, או אף פתרון?`, notes, true);
  }

  // ---------- the drawing ----------
  const point = (x: Root, h: Root) => `(${plain(x)}, ${plain(h)})`;
  const shape: Sketch = {
    curves: [
      { f: (x) => (fun.defined(x) ? value(x) : NaN), color: COLORS.sets[0], ...(R ? { from: R.lo.value, to: R.hi.value } : {}) },
      ...slanted.map((s) => ({ f: (x: number) => s.a.value * x + s.b.value, color: COLORS.grid, dashed: true, ...(slanted.length > 1 ? (s.side > 0 ? { from: 0 } : { to: 0 }) : {}) })),
    ],
    points: [
      ...holes.map((h) => ({ x: h.x.value, y: h.y.value, open: true })),
      ...crossings.filter((r) => !specials.some((s) => s.kind && samePlace(s.x, r))).map((r) => ({ x: r.value, y: 0 })),
      ...specials.filter((s) => s.kind).map((s) => ({ x: s.x.value, y: s.y!.value, label: point(s.x, s.y!), below: s.kind === "min", color: COLORS.sets[1] })),
      ...bends.map((b) => ({ x: b.x.value, y: b.y.value, color: COLORS.sets[2] })),
    ],
    verticals: verticals.map((r) => r.value),
    levels: levels.map((r) => r.value),
  };
  shape.box = windowOf(shape, R ? [R.lo.value, R.hi.value] : fun.cuts.map((c) => c.value));
  if (R) {
    const wide = R.hi.value - R.lo.value;
    Object.assign(shape.box, { left: Math.min(0, R.lo.value) - wide * 0.08, right: Math.max(0, R.hi.value) + wide * 0.08 });
  }
  const given = `$${head}=${tex(f)}$${R ? ` בתחום $${tex(R.lo.expr)}${R.closed ? "\\le " : "<"}${v}${R.closed ? "\\le " : "<"}${tex(R.hi.expr)}$` : ""}`;
  return {
    fun,
    question: `נתונה הפונקציה ${given}.\n${sections.filter((s) => s.id !== "symmetry").map((s, i) => `${i + 1}. ${s.question}${s.question.endsWith("?") ? "" : "."}`).join("\n")}`,
    sections,
    sketch: drawSketch(shape),
    seed: seedOf(fun, shape),
    points: [
      ...specials.flatMap((s) => (s.kind && s.y ? [{ kind: s.kind, x: s.x, y: s.y, edge: s.edge }] : [])),
      ...bends.map((b) => ({ kind: "inflection" as const, ...b })),
      ...crossings.map((x) => ({ kind: "x" as const, x, y: rootAt(0) })),
      ...(yAxis ? [{ kind: "y" as const, x: rootAt(0), y: yAxis }] : []),
    ],
    verified: sections.every((s) => s.verified),
  };
}

function safeLimit(e: Expr, v: string, side: 1 | -1): number | null {
  try {
    const n = limitOf(e, v, { at: side * Infinity, side });
    return n === "none" ? null : n;
  } catch {
    return null;
  }
}
/** "2·(−1)³ = −2", and only once when nothing is left to calculate. */
const shortened = (way: string, y: Root) => (way.replace(/\s/g, "") === tex(y.expr).replace(/\s/g, "") ? tex(y.expr) : `${way}${eq(y)}`);
const plain = (r: Root) => String(Number(r.value.toFixed(2))).replace("-", "−");

const DARK = "#000000";
/** The same picture for Desmos. */
export function seedOf(fun: Fun, s: Sketch, extra: GraphSeed["expressions"] = []): GraphSeed {
  const n = (x: number) => String(Number(x.toFixed(6)));
  const inX = (e: Expr) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${fun.v}(?![a-zA-Z])`, "g"), "x");
  const R = fun.range;
  const limits = R ? `\\left\\{${n(R.lo.value)}\\le x\\le ${n(R.hi.value)}\\right\\}` : "";
  return {
    expressions: [
      { latex: `${/^[fgh]$/.test(fun.name) ? `${fun.name}\\left(x\\right)` : "y"}=${inX(fun.f)}${limits}`, color: "#2d70b3" },
      ...extra,
      ...(s.verticals ?? []).map((x) => ({ latex: `x=${n(x)}`, color: "#888888", dashed: true })),
      ...(s.levels ?? []).map((y) => ({ latex: `y=${n(y)}`, color: "#888888", dashed: true })),
      ...s.points.map((p) => ({ latex: `\\left(${n(p.x)},${n(p.y)}\\right)`, color: DARK, ...(p.open ? { open: true } : {}) })),
    ],
    bounds: s.box ?? windowOf(s),
  };
}
