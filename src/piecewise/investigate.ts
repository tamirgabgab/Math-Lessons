import { fromPoly, hasVariable } from "../analysis/poly";
import type { GraphSeed } from "../graph/seed";
import { bin, hasTrig, num, toLatex, variable, type Expr } from "../investigate/expr";
import { checkLimit } from "../investigate/numeric";
import type { Step } from "../linalg/answers";
import { COLORS, type Skeleton } from "../probability/shapes";
import { at, close, Notes, NoWay, tex } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { conditions, domainStep, edges } from "../steps/equation";
import { sortRoots, writeSet, type Root } from "../steps/sets";
import { eq, plugged, pointTex, rootAt, valueAt, zerosOf } from "../study/base";
import { middle, spansOf, spanTex, table, type Span } from "../study/study";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import { ruleAt, ruleBeside, ruleFun, seamAt, sideLimit, write, type Piecewise } from "./read";
import { amountTex, continuity, differentiability, kinks, near as nearly, ownValue, place, prime, refuse, slopes, to, type Amount, type How, type Side } from "./smooth";

/** The whole investigation of a function that is given by cases. */
export interface Section {
  id: "domain" | "continuity" | "intercepts" | "asymptotes" | "derivative" | "extrema" | "monotonic" | "second";
  title: string;
  question: string;
  steps: Step[];
  verified: boolean;
}
export interface Investigation {
  question: string;
  sections: Section[];
  sketch: Skeleton[];
  seed: GraphSeed;
  verified: boolean;
}
export interface Special { x: Root; y: Root; kind: "max" | "min" | null; edge: boolean }

const same = (a: Root, b: Root) => close(a.value, b.value);
const signOf = (y: number) => (!Number.isFinite(y) || Math.abs(y) < 1e-11 ? 0 : Math.sign(y));
const unique = (list: readonly Root[]) => sortRoots(list).filter((r, i, all) => !i || !same(r, all[i - 1]));
const spread = (s: Span, n = 24): number[] => Array.from({ length: n }, (_, i) => {
  const t = (i + 0.5) / n;
  return s.lo && s.hi ? s.lo.value + (s.hi.value - s.lo.value) * t : s.lo ? s.lo.value + t * 6 : s.hi ? s.hi.value - 6 + t * 6 : -6 + 12 * t;
});
const f_ = (m: Piecewise, x: string) => `${m.name}\\left(${x}\\right)`;
const finite = (a: Amount): a is number => typeof a === "number" && Number.isFinite(a);

export function investigate(m: Piecewise, how: How, second = true, kinds = true): Investigation {
  refuse(m);
  const { v, head } = m;
  const fs = m.rules.map((r) => r.f);
  const funs = fs.map((_, i) => ruleFun(m, i));
  const sections: Section[] = [];
  const add = (id: Section["id"], title: string, question: string, notes: Notes, verified: boolean) => sections.push({ id, title, question, steps: notes.steps, verified });
  /** The rules that hold on an interval, and not only at a point. */
  const wide = fs.map((_, i) => m.on.includes(i));
  const defined = (x: number) => { const i = ruleAt(m, x); return i >= 0 && funs[i].defined(x) && Number.isFinite(at(fs[i], v, x)); };
  const value = (x: number) => (defined(x) ? at(fs[ruleAt(m, x)], v, x) : NaN);
  const plain = (s: Span) => defined(middle(s));

  // ---------- the domain ----------
  /** Where the expression of a rule stops being defined, inside its own part or at its end. */
  const own = fs.map((f, i) => (hasTrig(f) ? (wide[i] ? conditions(f).flatMap((c) => zerosOf(c.e, funs[i], new Notes()).roots) : []) : (edges(conditions(f), v) ?? [])));
  const holes = unique(own.flatMap((list, i) => list.filter((c) => seamAt(m, c.value) < 0 && ruleAt(m, c.value) === i)));
  const cuts = unique([...m.seams, ...holes]);
  const range = writeSet(cuts, defined, v);
  {
    const notes = new Notes();
    if (m.on.includes(-1) || m.at.includes(-1)) notes.aside("הכללים ניתנו רק בתחום", writeSet(m.seams, (x) => ruleAt(m, x) >= 0, v));
    m.rules.forEach((r, i) => {
      const list = conditions(r.f);
      if (!list.length) return;
      const inside = own[i].filter((c) => ruleAt(m, c.value) === i && !defined(c.value));
      notes.tell(`**הכלל $${tex(r.f)}$**, בתחום $${r.condition}$`);
      if (hasTrig(r.f)) notes.aside("הביטויים שיש עליהם הגבלה", list.map((c) => `${tex(c.e)}${c.rel}0`).join(",\\quad "));
      else domainStep(r.f, v, notes);
      const all = m.on.some((k, n) => k === i && spread(spansOf({ range: null }, m.seams)[n]).some((x) => !defined(x)));
      notes.tell(inside.length || all ? "חלק מהתחום של הכלל נפסל." : "כל התחום של הכלל הזה מותר.");
    });
    if (!notes.steps.length) notes.tell("אין באף כלל מכנה, שורש או לוגריתם עם המשתנה, ולכן כל כלל מוגדר בכל התחום שלו.");
    notes.aside("תחום ההגדרה", range);
    add("domain", "תחום הגדרה", "מצא את תחום ההגדרה של הפונקציה", notes, spansOf({ range: null }, cuts).every((s) => new Set(spread(s).map(defined)).size === 1));
  }

  // ---------- continuity ----------
  const cont = continuity(m, kinds);
  sections.push({ id: "continuity", title: "רציפות", question: "בדוק אם הפונקציה רציפה בכל נקודה", steps: cont.steps, verified: cont.verified });
  const continuousAt = (c: Root) => { const k = cont.seams.find((s) => same(s.c, c)); return k ? k.kind === "continuous" : defined(c.value); };

  // ---------- the axes ----------
  const zero: Root = { expr: num(0), value: 0 };
  const crossings: Root[] = [];
  {
    const notes = new Notes();
    let ok = true;
    const y0 = defined(0) ? ownValue(m, zero) : null;
    if (y0) notes.aside(`חיתוך עם ציר $y$: $${v}=0$ שייך לכלל של $${m.rules[ruleAt(m, 0)].condition}$`, `${f_(m, "0")}${eq(y0)}\\ \\Rightarrow\\ ${pointTex(zero, y0)}`);
    else notes.tell(`הפונקציה לא מוגדרת ב-$${v}=0$, ולכן אין חיתוך עם ציר $y$.`);
    notes.tell("חיתוך עם ציר $x$: משווים כל כלל לאפס, ובודקים שהפתרון שייך לתחום שלו.");
    m.rules.forEach((r, i) => {
      notes.tell(`**בתחום $${r.condition}$**`);
      if (!wide[i] || !hasVariable(r.f)) {
        // one point, or a constant
        const at0 = wide[i] ? at(r.f, v, 0) : at(r.f, v, m.seams[m.at.indexOf(i)].value);
        if (wide[i]) notes.tell(Math.abs(at0) < 1e-12 ? "הפונקציה שווה לאפס בכל התחום הזה, והגרף מונח על ציר $x$." : `הפונקציה קבועה ושונה מאפס, ולכן אין שם חיתוך.`);
        else m.seams.filter((_, k) => m.at[k] === i).forEach((c) => {
          const y = valueAt(r.f, v, c);
          const hit = Math.abs(y.value) < 1e-10;
          notes.aside(hit ? "הנקודה על הציר" : "הנקודה לא על הציר", `${f_(m, tex(c.expr))}${eq(y)}`);
          if (hit) crossings.push(c);
        });
        return;
      }
      ok &&= solveIn(i, r.f, notes, crossings);
    });
    const found = unique(crossings);
    if (found.length) notes.aside("נקודות החיתוך עם ציר $x$", found.map((r) => pointTex(r, zero)).join(",\\quad "));
    else notes.tell("אין חיתוך עם ציר $x$.");
    add("intercepts", "חיתוך עם הצירים", "מצא את נקודות החיתוך של הגרף עם הצירים", notes, ok);
  }
  /** Zeros of an expression inside the part of a rule. The others are written and crossed out. */
  function solveIn(i: number, e: Expr, notes: Notes, into: Root[]): boolean {
    notes.say("משווים לאפס", `${tex(e)}=0`);
    try {
      const { roots, complete } = zerosOf(e, funs[i], notes);
      const good = roots.filter((r) => ruleAt(m, r.value) === i && defined(r.value));
      const bad = roots.filter((r) => !good.includes(r));
      if (bad.length) notes.aside(`לא בתחום $${m.rules[i].condition}$, ולכן נפסל`, bad.map((r) => `${v}=${tex(r.expr)}\\ \\times`).join(",\\quad "));
      else if (good.length) notes.aside(`בתחום $${m.rules[i].condition}$, ולכן מתאים`, good.map((r) => `${v}=${tex(r.expr)}`).join(",\\quad "));
      if (bad.length && good.length) notes.aside("נשאר", good.map((r) => `${v}=${tex(r.expr)}`).join(",\\quad "));
      if (!good.length) notes.tell("אין פתרון בתחום הזה.");
      into.push(...good);
      return complete;
    } catch (error) {
      if (!(error instanceof NoWay)) throw error;
      notes.tell(`${error.message}.`);
      return false;
    }
  }

  // ---------- asymptotes ----------
  const beside = (c: number, side: Side): Amount => { const i = ruleBeside(m, c, side); return i < 0 || !Number.isFinite(value(c + side * 1e-5 * (1 + Math.abs(c)))) ? null : sideLimit(fs[i], v, c, side); };
  const verticals: Root[] = [];
  const levels: Root[] = [];
  const slanted: { a: number; b: number; side: Side }[] = [];
  {
    const notes = new Notes();
    let ok = true;
    for (const c of cuts) {
      const found = ([-1, 1] as const).flatMap((s) => { const n = beside(c.value, s); return n === null ? [] : [{ s, n }]; });
      if (!found.some(({ n }) => typeof n === "number" && !Number.isFinite(n))) continue;
      verticals.push(c);
      ok &&= found.every(({ s, n }) => typeof n !== "number" || checkLimit(value, c.value, s, n));
      notes.aside(`ליד ${place(m, c)}`, found.map(({ s, n }) => `\\lim_{${to(m, c, s)}}${head}=${amountTex(n)}`).join(",\\qquad "));
      notes.aside("אסימפטוטה אנכית", `${v}=${tex(c.expr)}`);
    }
    if (!verticals.length) notes.tell("אין נקודה שהפונקציה שואפת בה לאינסוף, ולכן **אין אסימפטוטה אנכית**.");
    const far = ([-1, 1] as const).filter((s) => [30, 300, 3000].every((x) => defined(s * (x + Math.max(0, ...m.seams.map((c) => Math.abs(c.value)))))));
    if (!far.length) notes.tell("התחום לא ממשיך לאינסוף, ולכן אין אסימפטוטה אופקית.");
    for (const s of far) {
      const i = s < 0 ? m.on[0] : m.on[m.on.length - 1];
      const INF = `${s < 0 ? "-" : ""}\\infty`;
      const n = sideLimit(fs[i], v, s * Infinity, s);
      if (n === null) { ok = false; notes.tell(`ההתנהגות כאשר $${v}\\to ${INF}$ לא הוכרעה, צריך לבדוק ידנית.`); continue; }
      if (n === "none") { notes.tell(`כאשר $${v}\\to ${INF}$ אין לפונקציה גבול.`); continue; }
      ok &&= checkLimit(value, s * Infinity, s, n);
      notes.aside(`כאשר $${v}\\to ${INF}$ הכלל הוא $${tex(fs[i])}$`, `\\lim_{${v}\\to ${INF}}${head}=${amountTex(n)}`);
      if (Number.isFinite(n)) {
        const y = rootAt(n);
        if (!levels.some((l) => same(l, y))) levels.push(y);
        notes.aside(hasVariable(fs[i]) ? `אסימפטוטה אופקית בצד ${s < 0 ? "שמאל" : "ימין"}` : `הפונקציה קבועה בצד ${s < 0 ? "שמאל" : "ימין"}, והגרף מונח על הישר`, `y=${tex(y.expr)}`);
        continue;
      }
      const a = sideLimit(bin("/", fs[i], variable(v)), v, s * Infinity, s);
      const b = finite(a) && Math.abs(a) > 1e-9 ? sideLimit(bin("-", fs[i], bin("*", rootAt(a).expr, variable(v))), v, s * Infinity, s) : null;
      const straight = finite(a) && finite(b) && [5, 9, 40].every((x) => { const X = s * x; return close(at(fs[i], v, X), a * X + b); });
      if (straight) notes.tell(`שם הגרף הוא הישר $y=${tex(fromPoly([b, a], v))}$ עצמו.`);
      else if (finite(a) && finite(b)) {
        slanted.push({ a, b, side: s });
        const [A, B] = [rootAt(a), rootAt(b)];
        notes.aside("אסימפטוטה משופעת $y=ax+b$", `a=\\lim\\frac{${head}}{${v}}=${tex(A.expr)},\\qquad b=\\lim\\left(${head}-a${v}\\right)=${tex(B.expr)}`);
      } else notes.tell("הפונקציה לא שואפת למספר, ולכן אין בצד הזה אסימפטוטה אופקית.");
    }
    add("asymptotes", "אסימפטוטות", "מצא את האסימפטוטות של הפונקציה", notes, ok);
  }

  // ---------- the derivative ----------
  const ds = slopes(m);
  const diff = differentiability(m, how, kinds);
  // continuity is already written in a section of its own
  sections.push({ id: "derivative", title: "הנגזרת וגזירות", question: "גזור את הפונקציה, ובדוק אם היא גזירה בכל נקודה", steps: diff.steps, verified: diff.verified });
  const smoothAt = (c: Root) => diff.points.find((p) => same(p.c, c));
  const slope = (x: number) => (defined(x) ? at(ds[ruleAt(m, x)], v, x) : NaN);

  // ---------- extrema ----------
  const flat = ds.map((d) => !hasVariable(d) && Math.abs(at(d, v, 0)) < 1e-12);
  const critical: Root[] = [];
  const corners = kinks(m, ds);
  const specials: Special[] = [];
  let steady = true;
  let complete = true;
  const continuousSeam = (c: Root) => seamAt(m, c.value) < 0 || continuousAt(c);
  const extremaNotes = new Notes();
  {
    const notes = extremaNotes;
    notes.tell("נקודות חשודות: מקומות שבהם הנגזרת מתאפסת, נקודות שבהן אין נגזרת, ונקודות התפר.");
    ds.forEach((d, i) => {
      if (!wide[i]) return;
      notes.tell(`**בתחום $${m.rules[i].condition}$**`);
      if (flat[i]) return notes.tell("הפונקציה קבועה, והנגזרת שווה לאפס בכל התחום הזה. אין כאן נקודת קיצון ממש.");
      if (!hasVariable(d)) return notes.aside("הנגזרת היא מספר, ולא מתאפסת", `${prime(m)}=${tex(d)}\\ne 0`);
      if (topConstant(d)) return notes.aside("המונה הוא מספר, ולכן הנגזרת לא מתאפסת", `${prime(m)}=${tex(d)}\\ne 0`);
      const found: Root[] = [];
      complete = solveIn(i, d, notes, found) && complete;
      critical.push(...found.filter((r) => seamAt(m, r.value) < 0 && Number.isFinite(slope(r.value)) && !corners.some((k) => same(k, r))));
    });
    const others = unique([...m.seams.filter((c) => defined(c.value)), ...corners]);
    if (others.length) notes.aside("ועוד נקודות חשודות: תפר, או נקודה בלי נגזרת", others.map((c) => `${v}=${tex(c.expr)}`).join(",\\ "));
  }
  const points = unique([...cuts, ...critical, ...corners]);
  const spans = spansOf({ range: null }, points);
  steady = spans.filter(plain).every((s) => new Set(spread(s).map((x) => signOf(slope(x))).filter((x) => x)).size <= 1);
  const spanBeside = (p: Root, side: Side) => spans.find((s) => (side > 0 ? s.lo : s.hi) === p);
  /** Is the graph beside p lower (−1) or higher (1) than the point? */
  const level = (p: Root, y: number, side: Side): number | null => {
    const s = spanBeside(p, side);
    if (!s || !plain(s)) return null;
    const lim = beside(p.value, side);
    if (typeof lim === "number" && !close(lim, y)) return lim > y ? 1 : -1;
    return side < 0 ? -signOf(slope(middle(s))) : signOf(slope(middle(s)));
  };
  for (const p of points) {
    const y = defined(p.value) ? ownValue(m, p) : null;
    if (!y) continue;
    const near = ([-1, 1] as const).map((s) => level(p, y.value, s));
    const seen = near.filter((x): x is number => x !== null);
    const kind = !seen.length ? null : seen.every((x) => x < 0) ? "max" : seen.every((x) => x > 0) ? "min" : null;
    specials.push({ x: p, y, kind, edge: seen.length === 1 });
  }
  const zeroSlope = (p: Root) => critical.some((c) => same(c, p)) || (!!smoothAt(p)?.smooth && nearly(smoothAt(p)!.left, 0));
  {
    const notes = extremaNotes;
    const mark = (s: Span, up: string, down: string) => (!plain(s) ? "\\times" : slope(middle(s)) > 1e-11 ? up : slope(middle(s)) < -1e-11 ? down : up === "+" ? "0" : "\\rightarrow");
    notes.aside("טבלה: מציבים בנגזרת מספר מכל תחום", table({ v, range: null, defined }, points, [
      { head: prime(m), at: (p) => (!defined(p.value) ? "\\times" : zeroSlope(p) ? "0" : smoothAt(p) && !smoothAt(p)!.smooth ? "\\nexists" : " "), on: (s) => mark(s, "+", "-") },
      { head, at: (p) => { const s = specials.find((x) => same(x.x, p)); return !defined(p.value) ? "\\times" : s?.kind ? `\\${s.kind}` : " "; }, on: (s) => mark(s, "\\nearrow", "\\searrow") },
    ]));
    for (const s of specials.filter((x) => !continuousSeam(x.x) && !x.edge)) {
      const [l, r] = [beside(s.x.value, -1), beside(s.x.value, 1)];
      notes.aside(`ב-${place(m, s.x)} הפונקציה לא רציפה, ולכן סימן הנגזרת לא מספיק. משווים את הערך בנקודה לערכים שלידה`, `${f_(m, tex(s.x.expr))}${eq(s.y)},\\quad ${[[l, -1], [r, 1]].map(([n, d]) => `\\lim_{${to(m, s.x, d as Side)}}${head}=${amountTex(n as Amount)}`).join(",\\quad ")}`);
      notes.tell(s.kind ? `הערך בנקודה ${s.kind === "max" ? "גדול" : "קטן"} מכל הערכים שלידה, ולכן זו נקודת **${s.kind === "max" ? "מקסימום" : "מינימום"}**.` : "בצד אחד הערכים גדולים יותר ובצד השני קטנים יותר, ולכן זו **לא נקודת קיצון**.");
    }
    const turning = specials.filter((s) => s.kind);
    for (const s of turning.filter((x) => continuousSeam(x.x) || x.edge)) notes.aside("מציבים בפונקציה כדי למצוא את $y$", `${f_(m, tex(s.x.expr))}=${shortened(plugged(fs[ruleAt(m, s.x.value)], v, s.x), s.y)}`);
    for (const s of specials.filter((x) => !x.kind && zeroSlope(x.x))) notes.tell(`ב-${place(m, s.x)} הנגזרת מתאפסת אבל לא מחליפה סימן, ולכן זו **לא נקודת קיצון**.`);
    notes.tell(turning.length ? `**נקודות הקיצון:** ${turning.map((s) => `$${pointTex(s.x, s.y)}$ ${s.kind === "max" ? "מקסימום" : "מינימום"}${s.edge ? " בקצה" : ""}`).join(", ")}.` : "**אין נקודות קיצון.**");
    // the values beside each point really are on one side of it
    const real = specials.every((s) => {
      const near = [-1, 1].flatMap((d) => [1e-3, 3e-4].map((h) => value(s.x.value + d * h * (1 + Math.abs(s.x.value))))).filter(Number.isFinite);
      return !s.kind || near.every((y) => (s.kind === "max" ? y <= s.y.value + 1e-12 : y >= s.y.value - 1e-12));
    });
    add("extrema", "נקודות קיצון", "מצא את נקודות הקיצון של הפונקציה וקבע את סוגן", notes, complete && steady && real);
  }

  /** Neighbouring parts are one part, when the function is continuous between them. */
  const joined = (list: readonly Span[], sign: (x: number) => number, want: number, through: (c: Root) => boolean): Span[] => {
    const out: Span[] = [];
    for (const s of list) {
      if (!plain(s) || signOf(sign(middle(s))) !== want) continue;
      const last = out[out.length - 1];
      if (last?.hi && last.hi === s.lo && through(s.lo)) last.hi = s.hi;
      else out.push({ ...s });
    }
    return out;
  };
  const spansTex = (list: Span[]) => (list.length ? list.map((s) => spanTex(s, v)).join("\\ \\lor\\ ") : "\\varnothing");
  {
    const notes = new Notes();
    const through = (c: Root) => defined(c.value) && continuousSeam(c);
    notes.aside(`הפונקציה עולה כאשר $${prime(m)}>0$`, `\\nearrow:\\quad ${spansTex(joined(spans, slope, 1, through))}`);
    notes.aside(`הפונקציה יורדת כאשר $${prime(m)}<0$`, `\\searrow:\\quad ${spansTex(joined(spans, slope, -1, through))}`);
    const still = joined(spans, slope, 0, through);
    if (still.length) notes.aside("הפונקציה קבועה", spansTex(still));
    add("monotonic", "תחומי עלייה וירידה", "מצא את תחומי העלייה והירידה של הפונקציה", notes, steady);
  }

  // ---------- the second derivative ----------
  const bends: { x: Root; y: Root }[] = [];
  if (second) {
    const notes = new Notes();
    const d2 = ds.map((d) => tidyDerivative(derivativeOf(d, v), v));
    const bend = (x: number) => (defined(x) ? at(d2[ruleAt(m, x)], v, x) : NaN);
    let ok = true;
    const roots: Root[] = [];
    d2.forEach((d, i) => {
      if (!wide[i]) return;
      notes.tell(`**בתחום $${m.rules[i].condition}$**`);
      notes.aside("גוזרים שוב", `${prime(m, 2)}=${tex(d)}`);
      if (!hasVariable(d)) return notes.tell(Math.abs(at(d, v, 0)) < 1e-12 ? "הגרף ישר, ואין לו קעירות." : "הנגזרת השנייה היא מספר ולא מתאפסת.");
      if (topConstant(d)) return notes.tell("המונה הוא מספר, ולכן הנגזרת השנייה לא מתאפסת.");
      ok = solveIn(i, d, notes, roots) && ok;
    });
    const more = hasTrig(fs[0]) ? [] : d2.flatMap((d, i) => (hasTrig(d) ? [] : (edges(conditions(d), v) ?? [])).filter((c) => ruleAt(m, c.value) === i && defined(c.value)));
    const marks = unique([...cuts, ...roots.filter((r) => seamAt(m, r.value) < 0), ...more]);
    const parts = spansOf({ range: null }, marks);
    ok &&= parts.filter(plain).every((s) => new Set(spread(s).map((x) => signOf(bend(x))).filter((x) => x)).size <= 1);
    const mark = (s: Span, up: string, down: string) => (!plain(s) ? "\\times" : signOf(bend(middle(s))) > 0 ? up : signOf(bend(middle(s))) < 0 ? down : up === "+" ? "0" : "-");
    notes.aside("טבלה: מציבים בנגזרת השנייה מספר מכל תחום", table({ v, range: null, defined }, marks, [
      { head: prime(m, 2), at: (p) => (!defined(p.value) ? "\\times" : seamAt(m, p.value) < 0 && close(bend(p.value), 0) ? "0" : " "), on: (s) => mark(s, "+", "-") },
      { head, at: (p) => (defined(p.value) ? " " : "\\times"), on: (s) => mark(s, "\\cup", "\\cap") },
    ]));
    for (const p of marks) {
      const [l, r] = [parts.find((s) => s.hi === p), parts.find((s) => s.lo === p)];
      if (!defined(p.value) || !l || !r || !plain(l) || !plain(r) || signOf(bend(middle(l))) * signOf(bend(middle(r))) >= 0) continue;
      const seam = smoothAt(p);
      // at a corner or a jump there is no tangent, so it isn't an inflection
      if (seam && !seam.smooth && !(nearly(seam.left, seam.right) && continuousSeam(p))) {
        notes.tell(`ב-${place(m, p)} הקעירות מתחלפת, אבל אין שם משיק, ולכן זו לא נקודת פיתול.`);
        continue;
      }
      bends.push({ x: p, y: ownValue(m, p)! });
    }
    notes.tell(bends.length ? `הסימן מתחלף, ולכן יש **נקודות פיתול**: ${bends.map((b) => `$${pointTex(b.x, b.y)}$`).join(", ")}.` : "**אין נקודות פיתול.**");
    const through = (c: Root) => defined(c.value) && (seamAt(m, c.value) < 0 || !!smoothAt(c)?.smooth);
    notes.aside(`קעורה כלפי מעלה כאשר $${prime(m, 2)}>0$`, `\\cup:\\quad ${spansTex(joined(parts, bend, 1, through))}`);
    notes.aside(`קעורה כלפי מטה כאשר $${prime(m, 2)}<0$`, `\\cap:\\quad ${spansTex(joined(parts, bend, -1, through))}`);
    add("second", "פיתול וקעירות", "מצא את נקודות הפיתול ואת תחומי הקעירות של הפונקציה", notes, ok);
  }

  // ---------- the drawing ----------
  const short = (r: Root) => String(Number(r.value.toFixed(2))).replace("-", "−");
  const curve = COLORS.sets[0];
  const ends = cuts.filter((c) => !verticals.includes(c) || defined(c.value));
  /** The empty circles, and the full one beside them. */
  const circles = ends.flatMap((c) => {
    const y = defined(c.value) ? value(c.value) : NaN;
    const sides = ([-1, 1] as const).map((s) => beside(c.value, s)).filter(finite);
    const empty = sides.filter((n, i) => !close(n, y) && sides.findIndex((k) => close(k, n)) === i);
    const cut = m.on[seamAt(m, c.value)] !== undefined && seamAt(m, c.value) >= 0 && (m.on[seamAt(m, c.value)] < 0 || m.on[seamAt(m, c.value) + 1] < 0);
    return [...empty.map((n) => ({ x: c.value, y: n, open: true, color: curve })), ...((empty.length || cut || !continuousAt(c)) && Number.isFinite(y) ? [{ x: c.value, y, color: curve }] : [])];
  });
  const turning = specials.filter((s) => s.kind);
  const shape: Sketch = {
    curves: [
      ...m.on.flatMap((i, k) => {
        if (i < 0) return [];
        const nudge = (x: number, s: Side) => x + s * 1e-9 * (1 + Math.abs(x));
        return [{ f: (x: number) => at(fs[i], v, x), color: curve, ...(k > 0 ? { from: nudge(m.seams[k - 1].value, 1) } : {}), ...(k < m.seams.length ? { to: nudge(m.seams[k].value, -1) } : {}) }];
      }),
      ...slanted.map((s) => ({ f: (x: number) => s.a * x + s.b, color: COLORS.grid, dashed: true, ...(s.side > 0 ? { from: 0 } : { to: 0 }) })),
    ],
    points: [
      ...circles.filter((c) => !turning.some((s) => close(s.x.value, c.x) && close(s.y.value, c.y))),
      ...unique(crossings).filter((r) => !turning.some((s) => same(s.x, r)) && !circles.some((c) => close(c.x, r.value))).map((r) => ({ x: r.value, y: 0 })),
      ...turning.map((s) => ({ x: s.x.value, y: s.y.value, label: `(${short(s.x)}, ${short(s.y)})`, below: s.kind === "min", color: COLORS.sets[1] })),
      ...bends.map((b) => ({ x: b.x.value, y: b.y.value, color: COLORS.sets[2] })),
    ],
    verticals: verticals.map((r) => r.value),
    levels: levels.filter((l) => m.on.some((i) => i >= 0 && hasVariable(fs[i]) && nearly(sideLimit(fs[i], v, (i === m.on[0] ? -1 : 1) * Infinity, i === m.on[0] ? -1 : 1), l.value))).map((r) => r.value),
  };
  shape.box = windowOf(shape, cuts.map((c) => c.value));
  return {
    question: `נתונה הפונקציה $${write(m)}$.\n${sections.map((s, i) => `${i + 1}. ${s.question}.`).join("\n")}`,
    sections,
    sketch: drawSketch(shape),
    seed: seedOf(m, shape),
    verified: sections.every((s) => s.verified),
  };
}
const topConstant = (e: Expr): boolean => (e.t === "neg" ? topConstant(e.a) : e.t === "bin" && e.op === "/" && !hasVariable(e.a));
const shortened = (way: string, y: Root) => (way.replace(/\s/g, "") === tex(y.expr).replace(/\s/g, "") ? tex(y.expr) : `${way}${eq(y)}`);

/** Desmos writes a function by cases as {x<1: x², x≥1: 2x−1}. */
export function seedOf(m: Piecewise, s: Sketch): GraphSeed {
  const n = (x: number) => String(Number(x.toFixed(6)));
  const inX = (e: Expr) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${m.v}(?![a-zA-Z])`, "g"), "x");
  const parts = m.seams.flatMap((c, k) => (m.at[k] >= 0 && m.at[k] !== m.on[k] && m.at[k] !== m.on[k + 1] ? [`x=${n(c.value)}:${inX(m.rules[m.at[k]].f)}`] : []));
  m.on.forEach((i, k) => {
    if (i < 0) return;
    const [lo, hi] = [m.seams[k - 1], m.seams[k]];
    const left = lo ? (m.at[k - 1] === i ? "\\ge " : ">") : "";
    const right = hi ? (m.at[k] === i ? "\\le " : "<") : "";
    const where = lo && hi ? `${n(lo.value)}${left === ">" ? "<" : "\\le "}x${right}${n(hi.value)}` : lo ? `x${left}${n(lo.value)}` : `x${right}${n(hi.value)}`;
    parts.push(`${where}:${inX(m.rules[i].f)}`);
  });
  return {
    expressions: [
      { latex: `${/^[fgh]$/.test(m.name) ? `${m.name}\\left(x\\right)` : "y"}=\\left\\{${parts.join(",")}\\right\\}`, color: "#2d70b3" },
      ...(s.verticals ?? []).map((x) => ({ latex: `x=${n(x)}`, color: "#888888", dashed: true })),
      ...(s.levels ?? []).map((y) => ({ latex: `y=${n(y)}`, color: "#888888", dashed: true })),
      ...s.points.map((p) => ({ latex: `\\left(${n(p.x)},${n(p.y)}\\right)`, color: "#000000", ...(p.open ? { open: true } : {}) })),
    ],
    bounds: s.box ?? windowOf(s),
  };
}
