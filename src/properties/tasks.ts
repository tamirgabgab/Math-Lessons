import { degree, fromPoly, hasVariable, toPoly, toRational, total } from "../analysis/poly";
import { cancel, simplify } from "../analysis/simplify";
import { sideLimit, typed } from "../piecewise/read";
import { bin, call, evaluate, neg, num, substitute, variable, type Expr } from "../investigate/expr";
import { COLORS } from "../probability/shapes";
import { at, close, fraction, isLong, isSum, Notes, NoWay, parts, replacePart, tex } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { conditions, domainStep, edges } from "../steps/equation";
import { solveFormula } from "../steps/formula";
import { writeSet, type Root } from "../steps/sets";
import { eq, plugged, rootAt, valueAt } from "../study/base";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import { middle, type Span } from "../study/study";
import { inX, INF, of, opening, own, PI, periodOf, periodRoot, repeats, said, samples, shapeOf, speed, wavesOf, writeValues, type Answer, type Given, type Shape } from "./base";

const BLUE = COLORS.sets[0];
const RED = COLORS.sets[1];
const n6 = (x: number) => String(Number(x.toFixed(6)));
const short = (x: number) => String(Number(x.toFixed(2))).replace("-", "−");
/** A sketch, and the same picture for Desmos. */
function pictures(shape: Sketch, expressions: Answer["seed"]["expressions"]): Pick<Answer, "sketch" | "seed"> {
  const box = shape.box ?? windowOf(shape);
  return { sketch: drawSketch({ ...shape, box }), seed: { expressions, bounds: box } };
}
/** {a ≤ x ≤ b} for Desmos. */
function limits(g: Given): string {
  const [lo, hi] = [g.part?.lo?.x.value, g.part?.hi?.x.value];
  return lo === undefined && hi === undefined ? "" : `\\left\\{${lo === undefined ? "" : `${n6(lo)}\\le `}x${hi === undefined ? "" : `\\le ${n6(hi)}`}\\right\\}`;
}
const inPart = (g: Given) => (x: number) => (g.defined(x) ? g.value(x) : NaN);
const letterOf = (g: Given) => (/^[fgh]$/.test(g.name) ? g.name : "f");

// ---------- the range ----------

export function range(g: Given): Answer {
  const notes = new Notes();
  notes.say("הפונקציה", `${g.head}=${tex(g.f)}`);
  opening(g, notes);
  const s = shapeOf(g, notes);
  writeValues(s, notes);
  notes.tell("בכל חלק הפונקציה רציפה, ולכן היא מקבלת את **כל הערכים** שבין הערכים בקצוות. מאחדים את החלקים.");
  notes.aside("התמונה: כל הערכים שהפונקציה מקבלת", s.image);
  const ys = samples(g).map(g.value);
  const verified = s.ok && ys.length > 20 && ys.every((y) => s.count(y) > 0 || s.marks.some((m) => Math.abs(m.value - y) < 1e-4 * (1 + Math.abs(y)))) && reached(s, g);
  const levels = s.marks.filter((m) => !close(m.value, 0)).map((m) => m.value);
  return {
    question: `מצא את התמונה (הטווח) של הפונקציה ${said(g)}.`, steps: notes.steps, answer: s.image, verified,
    ...pictures({ curves: [{ f: inPart(g), color: BLUE }], points: s.values.map((p) => ({ x: p.x.value, y: p.y.value, label: `(${short(p.x.value)}, ${short(p.y.value)})`, below: p.y.value < 0 })), levels, verticals: polesOf(s) },
      [{ latex: `${letterOf(g)}\\left(x\\right)=${inX(g.f, g.v)}${limits(g)}`, color: "#2d70b3" }, ...levels.map((y) => ({ latex: `y=${n6(y)}`, color: "#888888", dashed: true }))]),
  };
}
const polesOf = (s: Shape) => s.pieces.flatMap((p) => [[p.span.lo, p.from], [p.span.hi, p.to]] as const).flatMap(([r, n]) => (r && !Number.isFinite(n) ? [r.value] : []));
/** Every height of the range is really reached: numbers between the marks are looked for on the graph. */
function reached(s: Shape, g: Given): boolean {
  const xs = s.marks.map((m) => m.value);
  const tries = xs.length ? [xs[0] - 0.7, ...xs.slice(1).map((x, i) => (x + xs[i]) / 2), xs[xs.length - 1] + 0.7] : [0.4];
  return tries.filter((k) => s.count(k) > 0).every((k) => s.pieces.some((p) => xOn(p.span, g, k) !== null));
}
/** Where f = k on a part of the graph on which it only goes one way. */
function xOn(span: Span, g: Given, k: number): number | null {
  const wide = 1e7;
  let [a, b] = [span.lo ? span.lo.value + 1e-9 * (1 + Math.abs(span.lo.value)) : (span.hi?.value ?? 0) - wide, span.hi ? span.hi.value - 1e-9 * (1 + Math.abs(span.hi.value)) : (span.lo?.value ?? 0) + wide];
  // a large power has no value so far away
  for (let i = 0; i < 60 && !Number.isFinite(g.value(a)); i++) a = middle(span) + (a - middle(span)) / 2;
  for (let i = 0; i < 60 && !Number.isFinite(g.value(b)); i++) b = middle(span) + (b - middle(span)) / 2;
  const [ya, yb] = [g.value(a) - k, g.value(b) - k];
  if (!(ya * yb <= 0)) return null;
  for (let i = 0; i < 200; i++) { const m = (a + b) / 2; if ((g.value(m) - k) * ya > 0) a = m; else b = m; }
  return (a + b) / 2;
}

// ---------- one to one, and the inverse ----------

/** Neighbouring parts where the function goes the same way, as one part. */
function stretches(s: Shape, g: Given): { lo: Root | null; hi: Root | null; up: boolean }[] {
  const out: { lo: Root | null; hi: Root | null; up: boolean }[] = [];
  for (const { span, from, to } of s.pieces) {
    const last = out[out.length - 1];
    const up = to > from;
    if (last && last.hi && span.lo && close(last.hi.value, span.lo.value) && last.up === up && g.defined(span.lo.value)) last.hi = span.hi;
    else out.push({ lo: span.lo, hi: span.hi, up });
  }
  return out;
}
const partText = (g: Given, lo: Root | null, hi: Root | null, T = (r: Root) => typed(tex(r.expr))) => {
  const mark = (r: Root) => (g.defined(r.value) && Number.isFinite(g.value(r.value)) ? "≤" : "<");
  return lo && hi ? `${T(lo)}${mark(lo)}${g.v}${mark(hi)}${T(hi)}` : lo ? `${g.v}${mark(lo) === "≤" ? "≥" : ">"}${T(lo)}` : hi ? `${g.v}${mark(hi)}${T(hi)}` : "";
};
/** Two numbers with the same value, tidy ones if there are any. */
function twins(g: Given, s: Shape): [Root, Root] | null {
  if (s.period) {
    const x = [0, 1, -1].map((k) => (k * s.period!.value) / 4).find((t) => g.defined(t) && Number.isFinite(g.value(t)));
    if (x !== undefined) return [rootAt(x), rootAt(x + s.period.value)];
  }
  const list = [...Array.from({ length: 25 }, (_, i) => (i % 2 ? -1 : 1) * Math.ceil(i / 2)), ...[0.5, 1.5, 2.5, 1 / 3, 2 / 3].flatMap((x) => [x, -x]), ...(g.trig ? Array.from({ length: 49 }, (_, i) => ((i - 24) * Math.PI) / 6) : [])].filter((x) => g.defined(x) && Number.isFinite(g.value(x)));
  for (const a of list) for (const b of list) if (a < b - 1e-9 && close(g.value(a), g.value(b))) return [rootAt(a), rootAt(b)];
  const xs = s.marks.map((m) => m.value);
  for (const k of [...xs.slice(1).map((x, i) => (x + xs[i]) / 2), ...(xs.length ? [xs[0] - 0.5, xs[xs.length - 1] + 0.5] : []), ...xs]) {
    const at_ = [...s.pieces.flatMap((p) => { const x = xOn(p.span, g, k); return x === null ? [] : [x]; }), ...s.values.filter((p) => close(p.y.value, k)).map((p) => p.x.value)].sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > 1e-5);
    if (at_.length > 1) return [rootAt(at_[0]), rootAt(at_[1])];
  }
  return null;
}

/** Writes why the function is one to one, or two numbers that show that it isn't. */
function oneToOne(g: Given, notes: Notes): { yes: boolean; s: Shape; ok: boolean; smaller: string[] } {
  const s = shapeOf(g, notes);
  const parts_ = stretches(s, g);
  const heights = [...s.marks.map((m) => m.value), ...(s.marks.length ? [s.marks[0].value - 1, ...s.marks.slice(1).map((m, i) => (m.value + s.marks[i].value) / 2), s.marks[s.marks.length - 1].value + 1] : [0])];
  const yes = !s.period && heights.every((k) => s.count(k) <= 1);
  if (yes) {
    if (parts_.length === 1) notes.tell(`הפונקציה ${parts_[0].up ? "עולה" : "יורדת"} ממש בכל התחום, ולכן לשני מספרים שונים יש תמיד ערכים שונים: היא **חד־חד־ערכית**.`);
    else {
      writeValues(s, notes);
      notes.tell("בכל חלק הפונקציה הולכת רק בכיוון אחד, והערכים של חלקים שונים לא חופפים. לכן היא **חד־חד־ערכית**.");
    }
    return { yes, s, ok: s.ok, smaller: [] };
  }
  const pair = twins(g, s);
  if (pair) {
    const [a, b] = pair;
    const [ya, yb] = [valueAt(g.f, g.v, a), valueAt(g.f, g.v, b)];
    notes.aside("דוגמה נגדית: שני מספרים שונים עם אותו ערך", `${of(g, tex(a.expr))}${eq(ya)},\\qquad ${of(g, tex(b.expr))}${eq(yb)}`);
  }
  notes.tell("לכן הפונקציה **לא חד־חד־ערכית**, ואין לה פונקציה הפוכה בכל התחום הזה.");
  // one period: the part around the middle is the usual one
  const mid = s.period ? parts_.filter((p) => p.lo && p.hi && p.lo.value < 1e-9 && p.hi.value > -1e-9).sort((a, b) => b.lo!.value - a.lo!.value) : [];
  const offer = (mid.length ? mid : parts_).filter((p) => p.lo || p.hi).slice(0, 4);
  notes.tell(`אפשר לצמצם את התחום לחלק שבו הפונקציה הולכת רק בכיוון אחד, למשל ${offer.slice(0, 2).map((p) => `$${partText(g, p.lo, p.hi, (r) => tex(r.expr)).replace(/≤/g, "\\le ").replace(/≥/g, "\\ge ")}$`).join(" או ")}.`);
  return { yes, s, ok: s.ok && !!pair, smaller: offer.map((p) => partText(g, p.lo, p.hi)) };
}

export function injective(g: Given): Answer {
  const notes = new Notes();
  notes.say("הפונקציה", `${g.head}=${tex(g.f)}`);
  opening(g, notes);
  const { yes, s, ok, smaller } = oneToOne(g, notes);
  const pair = yes ? null : twins(g, s);
  const level = pair ? [g.value(pair[0].value)] : [];
  const xs = samples(g).slice(0, 220).sort((a, b) => a - b).filter((x, i, all) => !i || x - all[i - 1] > 1e-3);
  // what was decided has to agree with many values
  const agrees = !yes || new Set(xs.map((x) => g.value(x).toPrecision(9))).size === xs.length;
  return {
    question: `האם הפונקציה ${said(g)} חד־חד־ערכית?`, steps: notes.steps, answer: yes ? "חד־חד־ערכית" : "לא חד־חד־ערכית", verified: ok && agrees, smaller,
    ...pictures({ curves: [{ f: inPart(g), color: BLUE }], points: pair ? pair.map((p) => ({ x: p.value, y: level[0], label: `(${short(p.value)}, ${short(level[0])})` })) : s.values.map((p) => ({ x: p.x.value, y: p.y.value })), levels: level, verticals: polesOf(s) },
      [{ latex: `${letterOf(g)}\\left(x\\right)=${inX(g.f, g.v)}${limits(g)}`, color: "#2d70b3" }, ...level.map((y) => ({ latex: `y=${n6(y)}`, color: "#e8590c", dashed: true }))]),
  };
}

const fits = (g: Given, e: Expr, y: string, xs: readonly number[]) => xs.length > 0 && xs.every((x) => Math.abs(evaluate(e, { [y]: g.value(x) }) - x) < 1e-5 * (1 + Math.abs(x)));

export function inverse(g: Given): Answer {
  const notes = new Notes();
  notes.say("הפונקציה", `${g.head}=${tex(g.f)}`);
  opening(g, notes);
  notes.tell("**קודם בודקים שהפונקציה חד־חד־ערכית.** רק אז לכל ערך $y$ יש $x$ אחד שמתאים לו.");
  const { yes, s, ok, smaller } = oneToOne(g, notes);
  const question = `האם לפונקציה ${said(g)} יש פונקציה הפוכה? אם כן, מצא אותה ואת התחום שלה.`;
  if (!yes) return { ...injective(g), question, steps: notes.steps, answer: "אין פונקציה הפוכה בתחום הזה", smaller, verified: ok };

  notes.tell("**עכשיו מבודדים את $" + g.v + "$.** זו הפונקציה ההפוכה: מ-$y$ חוזרים ל-$" + g.v + "$.");
  const y = g.v === "y" ? "x" : "y";
  const xs = samples(g).filter((x) => Math.abs(g.value(x)) < 1e7 && Math.abs(slopeAt(g, x)) > 1e-6);
  const found = solveBack(g, y, notes, xs);
  const domain = s.image.replace(/(?<![\\a-z])y(?![a-z])/g, g.v);
  const inv = letterOf(g) + "^{-1}";
  const head = `${inv}\\left(${g.v}\\right)`;
  const base = { question, smaller: [] };
  const mirror = found ? substitute(found, y, variable(g.v)) : null;
  if (mirror) {
    notes.aside("מחליפים את שמות המשתנים, כדי שהמשתנה של ההפוכה יהיה שוב $" + g.v + "$", `${head}=${tex(mirror)}`);
  } else notes.tell(`ההפוכה **קיימת**, אבל לא נמצאה לה נוסחה פשוטה. אפשר עדיין למצוא ערכים שלה: אם $${of(g, "a")}=b$ אז $${inv}\\left(b\\right)=a$.`);
  // with a few parts they are already written
  if (s.image !== "y\\in\\mathbb{R}" && stretches(s, g).length === 1) writeValues(s, notes);
  notes.aside("תחום ההגדרה של ההפוכה הוא התמונה של הפונקציה", domain);
  notes.aside("והתמונה של ההפוכה היא תחום ההגדרה של הפונקציה", g.domain.replace(new RegExp(`(?<![\\\\a-z])${g.v}(?![a-z])`, "g"), y));
  const example = [2, 3, 1, 0, -1, 4, 5].filter((x) => g.defined(x) && !valueAt(g.f, g.v, rootAt(x)).approx).map((x) => ({ x, n: tex(valueAt(g.f, g.v, rootAt(x)).expr).length })).sort((a, b) => Math.max(a.n, 3) - Math.max(b.n, 3))[0]?.x ?? null;
  if (example !== null) {
    const [a, b] = [rootAt(example), valueAt(g.f, g.v, rootAt(example))];
    notes.aside("בדיקה עם מספר", `${of(g, tex(a.expr))}=${tex(b.expr)}\\ \\Rightarrow\\ ${inv}\\left(${tex(b.expr)}\\right)=${tex(a.expr)}`);
  }
  // back and forth: f⁻¹(f(x)) = x, and f(f⁻¹(y)) = y on the domain that was written
  const inside = Array.from({ length: 80 }, (_, i) => -8 + i * 0.2137).filter((k) => s.count(k) > 0);
  const back = !mirror || (fits(g, found!, y, xs) && inside.every((k) => { const x = at(mirror, g.v, k); return g.defined(x) && Math.abs(g.value(x) - k) < 1e-5 * (1 + Math.abs(k)); }));
  const pts = xs.filter((x) => Math.abs(x) < 6 && Math.abs(g.value(x)) < 6);
  const edge = pts.length ? Math.min(6, Math.max(2, ...pts.map((x) => Math.min(6, Math.max(Math.abs(x), Math.abs(g.value(x))))))) : 5;
  const box = { left: -edge * 1.15, right: edge * 1.15, bottom: -edge * 0.85, top: edge * 0.85 };
  const flipped = mirror ? (x: number) => (s.count(x) > 0 ? at(mirror, g.v, x) : NaN) : (x: number) => { for (const p of s.pieces) { const r = s.count(x) ? xOn(p.span, g, x) : null; if (r !== null) return r; } return NaN; };
  return {
    ...base, steps: notes.steps, answer: mirror ? `${head}=${tex(mirror)},\\quad ${domain}` : "ההפוכה קיימת, בלי נוסחה פשוטה", verified: ok && back,
    ...pictures({ curves: [{ f: inPart(g), color: BLUE, name: letterOf(g) }, { f: flipped, color: RED, name: `${letterOf(g)}⁻¹` }, { f: (x) => x, color: COLORS.grid, dashed: true }], points: [], box },
      [{ latex: `${letterOf(g)}\\left(x\\right)=${inX(g.f, g.v)}${limits(g)}`, color: "#2d70b3" }, ...(mirror ? [{ latex: `y=${inX(mirror, g.v)}${/\\sqrt|\\ln|\\log|arc/.test(tex(mirror)) && !g.part ? "" : between(s)}`, color: "#c74440" }] : [{ latex: `x=${inX(g.f, g.v).replace(/(?<![\\a-z])x(?![a-z])/g, "y")}`, color: "#c74440" }]), { latex: "y=x", color: "#888888", dashed: true }]),
  };
}
/** The range as limits for Desmos, when it's one interval. */
function between(s: Shape): string {
  const ends = s.pieces.flatMap((p) => [p.from, p.to]);
  if (s.pieces.length > 1) return "";
  const [lo, hi] = [Math.min(...ends), Math.max(...ends)];
  return lo === -Infinity && hi === Infinity ? "" : `\\left\\{${Number.isFinite(lo) ? `${n6(lo)}\\le ` : ""}x${Number.isFinite(hi) ? `\\le ${n6(hi)}` : ""}\\right\\}`;
}
const slopeAt = (g: Given, x: number) => { const h = 1e-5 * (1 + Math.abs(x)); return (g.value(x + h) - g.value(x - h)) / (2 * h); };

/** x from y = f(x), with the lines of the way. null: there is no formula. */
function solveBack(g: Given, y: string, notes: Notes, xs: readonly number[]): Expr | null {
  const Y = variable(y);
  const direct = notes.attempt(() => {
    try {
      const w = solveFormula(Y, g.f, g.v, true);
      notes.steps.push(...w.steps.filter((x) => !("why" in x && (x.why === "הנוסחה" || x.why === "הנוסחה המבודדת"))));
      notes.steps.splice(notes.steps.length - w.steps.length + 2, 0);
      return pick(w.found);
    } catch (e) {
      if (e instanceof NoWay) return null;
      throw e;
    }
  });
  if (direct) return turned(direct, y);
  // x/√(x² + 1): the square of it has no root
  if (parts(g.f, (e) => e.t === "call" && e.fn === "sqrt" && hasVariable(e)).length) {
    const squared = notes.attempt(() => {
      try {
        const both = simplify(bin("^", g.f, num(2)), {});
        notes.say("מעלים בריבוע כדי להיפטר מהשורש", `${y}^2=${tex(both)}`);
        const w = solveFormula(bin("^", Y, num(2)), both, g.v, true);
        notes.steps.push(...w.steps.filter((x) => !("why" in x && (x.why === "הנוסחה" || x.why === "הנוסחה המבודדת"))));
        const e = pick(w.found);
        if (e) return e;
        // the sign of x is the sign of y
        const same = w.found.find((c) => xs.every((x) => close(Math.abs(evaluate(c, { [y]: g.value(x) })), Math.abs(x))));
        const inner = same && parts(same, (x) => x.t === "call" && x.fn === "sqrt")[0] as Extract<Expr, { t: "call" }> | undefined;
        // x² = y²/D
        const q = inner && toRational(inner.args[0], y);
        if (!q || q[0].length !== 3 || q[0][0] || q[0][1]) return null;
        const c = q[0][2];
        const out = bin("/", Y, call("sqrt", rising(q[1].map((k) => k / c), y)));
        if (!fits(g, out, y, xs)) return null;
        notes.aside(`הסימן של $${g.v}$ הוא הסימן של $${y}$, ולכן`, `${g.v}=${tex(out)}`);
        return out;
      } catch (e) {
        if (e instanceof NoWay) return null;
        throw e;
      }
    });
    if (squared) return squared;
  }
  // (2^x − 1)/(2^x + 1): every x is in a power of the same base
  const powers = parts(g.f, (e) => e.t === "bin" && e.op === "^" && !hasVariable(e.a) && hasVariable(e.b)) as Extract<Expr, { t: "bin" }>[];
  if (!powers.length) return null;
  const base = powers[0].a;
  const t: Expr = variable("t");
  let e = g.f;
  for (const p of powers) {
    const k = toPoly(p.b, g.v);
    if (tex(p.a) !== tex(base) || !k || k.length !== 2 || k[0] !== 0 || !Number.isInteger(k[1])) return null;
    e = replacePart(e, p, k[1] === 1 ? t : bin("^", t, num(k[1])));
  }
  if (JSON.stringify(e).includes(`"name":"${g.v}"`)) return null;
  return notes.attempt(() => {
    try {
      const u = bin("^", base, variable(g.v));
      notes.aside(`מסמנים $t=${tex(u)}$ (מספר חיובי)`, `${tex(e)}=${y}`);
      const w = solveFormula(Y, e, "t", true);
      notes.steps.push(...w.steps.slice(1, -1));
      const ts = w.found.filter((c) => xs.every((x) => close(evaluate(c, { [y]: g.value(x) }), at(u, g.v, x))));
      if (!ts.length) return null;
      if (w.found.length > 1) notes.aside("$t$ חיובי, ולכן מתאים רק", `t=${tex(ts[0])}`);
      const isE = base.t === "const";
      const inside = turned(ts[0], y);
      const x = isE ? call("ln", inside) : bin("/", call("ln", inside), call("ln", base));
      notes.say("חוזרים ל-$" + g.v + "$ בעזרת לוגריתם", `${g.v}=${tex(x)}`);
      return fits(g, x, y, xs) ? x : null;
    } catch (error) {
      if (error instanceof NoWay) return null;
      throw error;
    }
  });

  function pick(list: readonly Expr[]): Expr | null {
    const good = list.find((c) => fits(g, c, y, xs));
    if (good) {
      if (list.length > 1) notes.aside(`בוחרים את האפשרות שבה $${g.v}$ בתחום $${g.domain}$`, `${g.v}=${tex(good)}`);
      return good;
    }
    // sin on [π/2, 3π/2]: the angle isn't the usual one
    for (const c of list) for (const a of parts(c, (e) => e.t === "call" && /^a(sin|cos|tan)$/.test(e.fn))) {
      for (const k of [0, 1, -1, 2, -2]) for (const sign of [1, -1]) {
        if (!k && sign > 0) continue;
        const turn = k === 0 ? null : Math.abs(k) === 1 ? (k > 0 ? PI : neg(PI)) : bin("*", num(k), PI);
        const angle = !turn ? neg(a) : bin(sign > 0 ? "+" : "-", turn, a);
        const e = replacePart(c, a, angle);
        if (!fits(g, e, y, xs)) continue;
        notes.aside("הפונקציה ההפוכה של המחשבון נותנת זווית בתחום אחר. בתחום שלנו הזווית היא", `${tex(a)}\\ \\longrightarrow\\ ${tex(angle)}`);
        notes.say("ולכן", `${g.v}=${tex(e)}`);
        return e;
      }
    }
    return null;
  }
}

/** (−x − 1)/(x − 1) is written (x + 1)/(1 − x). */
function turned(e: Expr, y: string): Expr {
  if (e.t !== "bin" || e.op !== "/") return e;
  const [p, q] = [toPoly(e.a, y), toPoly(e.b, y)];
  if (!p || !q || p[p.length - 1] >= 0) return e;
  const flip = (list: readonly number[]) => rising(list.map((c) => -c + 0), y);
  return bin("/", flip(p), flip(q));
}

/** 1 − x and not −x + 1. */
const rising = (p: readonly number[], v: string): Expr => (p[p.length - 1] < 0 && p[0] > 0 ? total(p.map((c, k) => fromPoly([...Array<number>(k).fill(0), c], v)).filter((_, k) => p[k] !== 0)) : fromPoly([...p], v));
const ordered = (e: Expr, v: string): Expr => { const p = toPoly(e, v); return p ? rising(p, v) : e.t === "bin" && e.op === "/" ? bin("/", ordered(e.a, v), ordered(e.b, v)) : e; };

// ---------- composition ----------

/** The shortest of a few equal forms. Equal is checked wherever the first form is defined. */
function shorter(e: Expr, v: string): Expr {
  const holds = domainStep(e, v, new Notes()).holds;
  const xs = Array.from({ length: 160 }, (_, i) => -8 + i * 0.1037).filter((x) => holds(x) && Number.isFinite(at(e, v, x)));
  const quotient = (x: Expr) => { const q = toRational(x, v); return q ? ordered(cancel(degree(q[1]) < 1 ? fromPoly(q[0], v) : bin("/", fromPoly(q[0], v), fromPoly(q[1], v)), v), v) : x; };
  const forms = [quotient, (e: Expr) => simplify(e, {}), (e: Expr) => { const p = toPoly(e, v); return p ? fromPoly(p, v) : e; }, (e: Expr) => { const s = simplify(e, {}); const p = toPoly(s, v); return p ? fromPoly(p, v) : s; }, (e: Expr) => dropAbs(simplify(e, {}))];
  // √(x²) is |x|, also when that is longer to write
  let start = e;
  for (const a of parts(e, (x) => x.t === "call" && x.fn === "sqrt")) { const u = (a as Extract<Expr, { t: "call" }>).args[0]; if (u.t === "bin" && u.op === "^" && u.b.t === "num" && u.b.v === 2) start = replacePart(start, a, call("abs", u.a)); }
  return forms.reduce<Expr>((best, form) => {
    let x: Expr;
    try { x = form(start); } catch { return best; }
    const t = tex(x);
    return t.length < tex(best).length && !isLong(t) && xs.length > 3 && xs.every((a) => close(at(x, v, a), at(e, v, a))) ? x : best;
  }, start);
}
/** |x| is x where only x ≥ 0 is allowed. */
const dropAbs = (e: Expr): Expr => { let out = e; for (const a of parts(e, (x) => x.t === "call" && x.fn === "abs")) out = replacePart(out, a, (a as Extract<Expr, { t: "call" }>).args[0]); return out; };

export function compose(f: Given, g0: Given, point = ""): Answer {
  // both are written with x
  const g = g0.v === f.v ? g0 : { ...g0, f: substitute(g0.f, g0.v, variable(f.v)), v: f.v, head: `${g0.name}(${f.v})` };
  const [F, G] = f.name === g.name || f.name === "y" || g.name === "y" ? ["f", "g"] : [f.name, g.name];
  const x = f.v;
  const notes = new Notes();
  notes.aside("הפונקציות", `${F}(${x})=${tex(f.f)},\\qquad ${G}(${x})=${tex(g.f)}`);
  let ok = true;
  const one = (a: Expr, b: Expr, A: string, B: string) => {
    notes.tell(`**$(${A}\\circ ${B})(${x})=${A}\\left(${B}(${x})\\right)$**: קודם $${B}$ ואחר כך $${A}$.`);
    const raw = substitute(a, x, b);
    notes.say(`במקום $${x}$ בפונקציה $${A}$ מציבים את $${B}(${x})=${tex(b)}$`, `${A}\\left(${tex(b)}\\right)=${tex(raw)}`);
    const plain = shorter(raw, x);
    if (tex(plain) !== tex(raw)) notes.say("מפשטים", `${A}\\left(${B}(${x})\\right)=${tex(plain)}`);
    const [inner, outer] = [conditions(b), conditions(a)];
    let holds: (t: number) => boolean = () => true;
    let domain = `${x}\\in\\mathbb{R}`;
    if (!inner.length && !outer.length) notes.tell(`שתי הפונקציות מוגדרות לכל מספר, ולכן גם ההרכבה מוגדרת לכל $${x}$.`);
    else {
      notes.tell(`התחום: $${x}$ צריך להיות בתחום של $${B}$, וגם $${B}(${x})$ צריך להיות בתחום של $${A}$. בודקים **לפני** הפישוט.`);
      const all = conditions(raw);
      const line = new Notes();
      const d = domainStep(raw, x, line);
      holds = d.holds;
      if (!all.length) notes.tell("הביטוי שמתקבל מקיים את זה תמיד.");
      else if (wavesOf(raw).length) { domain = all.map((c) => `${tex(c.e)}${c.rel}0`).join(",\\quad "); notes.aside("תחום ההגדרה", domain); }
      else {
        const points = edges(all, x);
        domain = points ? writeSet(points, holds, x) : d.set;
        notes.steps.push(...line.steps);
        if (domain === "\\varnothing") notes.tell("אין אף מספר שמתאים, ולכן **ההרכבה לא מוגדרת**.");
      }
    }
    // the composition, one step after the other
    const xs = Array.from({ length: 200 }, (_, i) => -9 + i * 0.0911);
    ok &&= xs.every((t) => { const y = at(a, x, at(b, x, t)); return Number.isFinite(y) === holds(t) && (!holds(t) || close(at(plain, x, t), y)); });
    return { raw, plain, domain, holds, latex: `${A}\\left(${B}(${x})\\right)=${tex(plain)}` };
  };
  const fg = one(f.f, g.f, F, G);
  const gf = one(g.f, f.f, G, F);
  const xs = Array.from({ length: 200 }, (_, i) => -9 + i * 0.0911);
  const equal = xs.every((t) => fg.holds(t) === gf.holds(t) && (!fg.holds(t) || close(at(fg.plain, x, t), at(gf.plain, x, t))));
  const back = (h: typeof fg) => tex(h.plain) === x;
  if (equal && back(fg)) notes.tell(`בשני הסדרים מתקבל $${x}$, ולכן כל אחת מהן היא **הפונקציה ההפוכה** של השנייה.`);
  else if (back(fg) || back(gf)) notes.tell(`קיבלנו $${x}$, אבל רק בתחום שכתוב: הפונקציות הפוכות זו לזו כשמצמצמים את התחום.`);
  else notes.tell(equal ? "כאן שתי ההרכבות שוות. זה מקרה מיוחד: בדרך כלל הסדר חשוב." : "שתי ההרכבות **שונות**: הסדר חשוב.");
  let at0: number | null = null;
  if (point.trim()) {
    const p = pointOf(point);
    const inner = g.defined(p.value) ? valueAt(g.f, x, p) : null;
    const outer = inner && f.defined(inner.value) ? valueAt(f.f, x, inner) : null;
    if (outer) at0 = p.value;
    notes.aside(`מספר לדוגמה: $${x}=${tex(p.expr)}$`, !inner ? `${G}\\left(${tex(p.expr)}\\right)\\ \\times` : `${G}\\left(${tex(p.expr)}\\right)${eq(inner)}\\ \\Rightarrow\\ ${F}\\left(${tex(inner.expr)}\\right)${outer ? eq(outer) : "\\ \\times"}`);
    if (!outer) notes.tell("המספר לא בתחום של ההרכבה.");
  }
  const h = (t: number) => (fg.holds(t) ? at(fg.plain, x, t) : NaN);
  return {
    question: `נתונות הפונקציות $${F}(${x})=${tex(f.f)}$ ו-$${G}(${x})=${tex(g.f)}$. מצא את $${F}(${G}(${x}))$ ואת $${G}(${F}(${x}))$, ואת התחום של כל אחת.`,
    steps: notes.steps, answer: `${fg.latex}\\ \\ (${fg.domain}),\\qquad ${gf.latex}\\ \\ (${gf.domain})`, verified: ok,
    ...pictures({ curves: [{ f: f.value, color: BLUE, name: F }, { f: g.value, color: COLORS.sets[2], name: G }, { f: h, color: RED, name: `${F}∘${G}` }], points: at0 === null ? [] : [{ x: at0, y: h(at0) }], box: { left: -6, right: 6, bottom: -4.4, top: 4.4 } },
      [{ latex: `${F}\\left(x\\right)=${inX(f.f, x)}`, color: "#2d70b3" }, { latex: `${G}\\left(x\\right)=${inX(g.f, x)}`, color: "#388c46" }, { latex: `y=${F}\\left(${G}\\left(x\\right)\\right)`, color: "#c74440" }]),
  };
}
const pointOf = (raw: string): Root => {
  const s = Number(raw.trim());
  if (raw.trim() && Number.isFinite(s)) return rootAt(s);
  const f = /^\s*(-?\d+)\s*\/\s*(\d+)\s*$/.exec(raw);
  if (f && Number(f[2])) return rootAt(Number(f[1]) / Number(f[2]));
  throw new NoWay("המספר לבדיקה צריך להיות מספר, כמו 2 או 1/2");
};

// ---------- even and odd ----------

/** f(−x), with the minus taken out wherever it can be: sin(−2x) is −sin 2x, and (−x)⁴ is x⁴. */
function mirrored(e: Expr, v: string): Expr {
  const kind = (x: Expr): 1 | -1 | 0 => { const ts = [0.23, 0.71, 0.94].map((t) => [at(x, v, t), at(x, v, -t)]); return ts.every(([a, b]) => close(a, b)) ? 1 : ts.every(([a, b]) => close(a, -b)) ? -1 : 0; };
  if (!hasVariable(e)) return e;
  if (e.t === "var") return neg(e);
  if (e.t === "neg") return neg(mirrored(e.a, v));
  if (e.t === "call") {
    const k = kind(e.args[0]);
    if (e.args.length === 1 && k < 0 && /^(sin|tan|cot|asin|atan|cbrt)$/.test(e.fn)) return neg(e);
    if (e.args.length === 1 && (k > 0 || (k < 0 && /^(cos|abs)$/.test(e.fn)))) return e;
    return { ...e, args: e.args.map((a) => mirrored(a, v)) };
  }
  if (e.t === "bin" && e.op === "^" && !hasVariable(e.b)) {
    const n = evaluate(e.b, {});
    const k = kind(e.a);
    if (k && Number.isInteger(n)) return k < 0 && n % 2 ? neg(e) : e;
  }
  return e.t === "bin" ? bin(e.op, mirrored(e.a, v), mirrored(e.b, v)) : e;
}

export function parity(g: Given): Answer {
  const { f, v } = g;
  const notes = new Notes();
  notes.say("הפונקציה", `${g.head}=${tex(f)}`);
  opening(g, notes);
  const question = `בדוק אם הפונקציה ${said(g)} זוגית, אי־זוגית או אף אחת מהן.`;
  const xs = Array.from({ length: 120 }, (_, i) => 0.03 + i * 0.0731);
  const odd1 = [...g.cuts.map((c) => c.value), ...xs].find((x) => g.defined(x) !== g.defined(-x));
  const curve = { f: inPart(g), color: BLUE };
  const seed = [{ latex: `${letterOf(g)}\\left(x\\right)=${inX(f, v)}${limits(g)}`, color: "#2d70b3" }];
  if (odd1 !== undefined) {
    notes.tell(`התחום **לא סימטרי** סביב $0$: יש בו מספר $${v}$ שהנגדי שלו $-${v}$ לא בתחום. לכן הפונקציה לא זוגית ולא אי־זוגית, ואין צורך להציב.`);
    return { question, steps: notes.steps, answer: "לא זוגית ולא אי־זוגית", verified: true, ...pictures({ curves: [curve], points: [], verticals: [] }, seed) };
  }
  if (g.domain !== `${v}\\in\\mathbb{R}`) notes.tell("התחום סימטרי סביב $0$, ולכן אפשר להמשיך.");
  const good = xs.filter((x) => g.defined(x) && Number.isFinite(g.value(x)));
  const even = good.every((x) => close(g.value(x), g.value(-x)));
  const odd = good.every((x) => close(g.value(x), -g.value(-x)));
  const minus = variable(v);
  const raw = plugged(f, v, { expr: neg(minus), value: 0 });
  const e = mirrored(f, v);
  let mid = e;
  try { const s = simplify(e, {}); if (!isLong(tex(s))) mid = s; } catch { /* the first form is enough */ }
  const waves = [...new Set(wavesOf(f).map((w) => w.fn))];
  const same = (a: string, b: string) => a.replace(/\s/g, "") === b.replace(/\s/g, "");
  const show = tex(mid);
  const target = even ? tex(f) : odd ? (isSum(f) || f.t === "neg" ? `-\\left(${tex(f)}\\right)` : `-${tex(f)}`) : "";
  const line = [`${of(g, `-${v}`)}=${raw}`, ...(same(show, raw) || same(show, target) ? [] : [show])].join("=");
  notes.say(`מציבים $-${v}$ במקום $${v}$`, line);
  if (waves.length) notes.tell(`משתמשים בזהויות: ${waves.map((w) => `$\\${w}\\left(-${v}\\right)=${w === "cos" ? "" : "-"}\\${w} ${v}$`).join(", ")}.`);
  if (even || odd) {
    if (!same(line.slice(line.lastIndexOf("=") + 1), target)) notes.aside(even ? "מסדרים, ומקבלים בדיוק את הפונקציה" : "מסדרים, ומקבלים את הפונקציה עם מינוס", `${of(g, `-${v}`)}=${target}=${even ? "" : "-"}${g.head}`);
    else notes.aside(even ? "קיבלנו בדיוק את הפונקציה" : "קיבלנו את הפונקציה עם מינוס", `${of(g, `-${v}`)}=${even ? "" : "-"}${g.head}`);
    notes.tell(even && odd ? "הפונקציה היא $0$, והיא גם זוגית וגם אי־זוגית." : even ? "הפונקציה **זוגית**: הגרף סימטרי ביחס לציר $y$." : "הפונקציה **אי־זוגית**: הגרף סימטרי ביחס לראשית.");
    if (odd && !even && !close(0, g.defined(0) ? g.value(0) : 0)) notes.tell("הערך ב-$0$ חייב להיות $0$.");
    notes.tell(even ? "שימושי: $\\int_{-a}^{a}=2\\int_{0}^{a}$, ומספיק לחקור את הצד החיובי." : "שימושי: $\\int_{-a}^{a}=0$, ומספיק לחקור את הצד החיובי.");
  } else {
    const a = [1, 2, 3, 0.5, Math.PI / 6, Math.PI / 4].find((x) => g.defined(x) && Number.isFinite(g.value(x)) && !close(g.value(x), g.value(-x)) && !close(g.value(x), -g.value(-x)));
    const x = rootAt(a ?? good.find((t) => !close(g.value(t), g.value(-t)) && !close(g.value(t), -g.value(-t))) ?? 1);
    const other: Root = { expr: x.expr.t === "num" ? num(-x.expr.v) : neg(x.expr), value: -x.value };
    notes.aside("זה לא שווה לפונקציה וגם לא לנגדית שלה. מספיק מספר אחד כדי להראות את זה", `${of(g, tex(x.expr))}${eq(valueAt(f, v, x))},\\qquad ${of(g, tex(other.expr))}${eq(valueAt(f, v, other))}`);
    notes.tell("הערכים לא שווים וגם לא נגדיים, ולכן הפונקציה **לא זוגית ולא אי־זוגית**.");
  }
  const p = [1, 1.5, 2, 0.5, 3].find((x) => g.defined(x) && Math.abs(g.value(x)) < 20) ?? good[0];
  const pts = [p, -p].map((x) => ({ x, y: g.value(x), label: `(${short(x)}, ${short(g.value(x))})` }));
  const far = g.range ? Math.max(Math.abs(g.range.lo.value), Math.abs(g.range.hi.value)) : 4;
  const poles = g.cuts.filter((c) => !g.defined(c.value) && Math.abs(c.value) < far && Math.abs(g.value(c.value + 1e-7)) + Math.abs(g.value(c.value - 1e-7)) > 1e4).map((c) => c.value);
  const shape: Sketch = { curves: [curve, ...(odd && !even ? [{ f: (x: number) => (g.value(p) / p) * x, color: COLORS.grid, dashed: true, from: -p, to: p }] : [])], points: pts, verticals: poles };
  const w = windowOf(shape);
  return { question, steps: notes.steps, answer: even ? "זוגית" : odd ? "אי־זוגית" : "לא זוגית ולא אי־זוגית", verified: good.length > 10, ...pictures({ ...shape, box: { ...w, left: -far, right: far } }, seed) };
}

// ---------- the period ----------

export function period(g: Given): Answer {
  const { f, v } = g;
  const notes = new Notes();
  notes.say("הפונקציה", `${g.head}=${tex(f)}`);
  const question = `האם הפונקציה ${said(g)} מחזורית? אם כן, מצא את המחזור הקטן ביותר.`;
  const no = (verified = true, answer = "לא מחזורית"): Answer => ({
    question, steps: notes.steps, answer, verified,
    ...pictures({ curves: [{ f: inPart(g), color: BLUE }], points: [], box: { ...windowOf({ curves: [{ f: inPart(g), from: -10, to: 10 }], points: [] }, [-7, 7]) } }, [{ latex: `${letterOf(g)}\\left(x\\right)=${inX(f, v)}${limits(g)}`, color: "#2d70b3" }]),
  });
  if (g.part) {
    notes.tell("בפונקציה מחזורית, אם $" + v + "$ בתחום אז גם $" + v + "+T$, $" + v + "+2T$ וכן הלאה. התחום הנתון לא מאפשר את זה, ולכן הפונקציה **לא מחזורית** בתחום הזה.");
    return no();
  }
  notes.tell(`מחפשים מספר חיובי $T$ שמקיים $${of(g, `${v}+T`)}=${g.head}$ לכל $${v}$ בתחום.`);
  const waves = wavesOf(f);
  const p = periodOf(g);
  if (p) {
    const seen = new Set<string>();
    waves.forEach((w, i) => {
      const t = tex(w);
      if (seen.has(t)) return;
      seen.add(t);
      const k = rootAt(speed(w, v)!);
      const turn = own(w) === 1 ? "\\pi" : "2\\pi";
      const kt = k.approx ? tex(periodRoot(own(w), k.value).expr) : null;
      notes.aside(`המחזור של $${t}$ הוא $\\frac{${turn}}{|k|}$, כאשר $k$ הוא המקדם של $${v}$`, close(k.value, 1) ? `T_{${seen.size}}=${turn}` : kt ? `T_{${seen.size}}=${kt}` : `T_{${seen.size}}=\\frac{${turn}}{${tex(k.expr)}}${tex(p.each[i].expr).replace(/\s/g, "") === `\\frac{${turn}}{${tex(k.expr)}}` ? "" : `=${tex(p.each[i].expr)}`}`);
    });
    const distinct = p.each.filter((r, i, all) => all.findIndex((q) => close(q.value, r.value)) === i);
    if (distinct.length > 1) {
      notes.aside("מחזור משותף: המספר הקטן ביותר שהוא כפולה שלמה של כל המחזורים", `T=${distinct.map((r) => `${Math.round(p.common.value / r.value)}\\cdot ${/\\frac|^[\d\\a-z ]+$/.test(tex(r.expr)) ? tex(r.expr) : `\\left(${tex(r.expr)}\\right)`}`).join("=")}=${tex(p.common.expr)}`);
    }
    if (!close(p.common.value, p.T.value)) {
      const n = Math.round(p.common.value / p.T.value);
      notes.tell(`זה מחזור, אבל לא בטוח שהוא הקטן ביותר. בודקים את $\\frac{T}{${n}}=${tex(p.T.expr)}$.`);
      const moved = waves.filter((w, i, all) => all.findIndex((u) => tex(u) === tex(w)) === i).map((w) => {
        const sign = [1, -1].find((s) => [0.31, 0.92, 1.7].every((x) => close(at(w, v, x + p.T.value), s * at(w, v, x))));
        return sign ? `${tex(w)}\\ \\longrightarrow\\ ${sign < 0 ? "-" : ""}${tex(w)}` : null;
      });
      if (moved.every(Boolean)) notes.aside(`אחרי הזזה ב-$${tex(p.T.expr)}$ הביטוי כולו לא משתנה`, moved.join(",\\qquad "));
    }
    const w = waves[0];
    const k = speed(w, v)!;
    const shift = rootAt(k * p.T.value);
    const inner = w.args[0];
    if (waves.length === 1 && close(p.common.value, p.T.value) && !shift.approx) notes.aside("בדיקה", `${of(g, `${v}+${tex(p.T.expr)}`)}:\\quad \\${w.fn}\\left(${tex(inner)}${evaluate(inner, { [v]: 1 }) > evaluate(inner, { [v]: 0 }) ? "+" : "-"}${tex(shift.expr)}\\right)=${tex(w)}`);
    else {
      const x = [0, Math.PI / 2, Math.PI / 6, Math.PI / 4, 1].find((t) => g.defined(t) && Number.isFinite(g.value(t)) && Math.abs(g.value(t)) > 1e-9) ?? 0.3;
      const [a, b] = [rootAt(x), rootAt(x + p.T.value)];
      notes.aside("בדיקה עם מספר (זה נכון לכל מספר)", `${of(g, tex(a.expr))}${eq(valueAt(f, v, a))},\\qquad ${of(g, tex(b.expr))}${eq(valueAt(f, v, b))}`);
    }
    notes.aside("המחזור הקטן ביותר", `T=${tex(p.T.expr)}`);
    const T = p.T.value;
    const box = { ...windowOf({ curves: [{ f: g.value, from: -T, to: 1.6 * T }], points: [] }, [-T, 1.6 * T]), left: -T * 1.2, right: T * 1.8 };
    return {
      question, steps: notes.steps, answer: `T=${tex(p.T.expr)}`, verified: repeats(g, T) && [2, 3, 5, 7, 11, 13].every((n) => !repeats(g, T / n)),
      ...pictures({ curves: [{ f: g.value, color: BLUE, from: -T * 1.2, to: T * 1.8 }, { f: g.value, color: RED, from: 0, to: T }], points: [], verticals: [0, T], box }, [{ latex: `${letterOf(g)}\\left(x\\right)=${inX(f, v)}`, color: "#2d70b3" }, { latex: `x=${n6(T)}`, color: "#888888", dashed: true }]),
    };
  }
  // reasons why there is no period
  const far = ([1, -1] as const).filter((s) => [30, 300, 3000].every((x) => g.defined(s * x)));
  if (!waves.length && far.length < 2) {
    notes.tell("בפונקציה מחזורית התחום חוזר על עצמו לשני הצדדים, והתחום כאן לא כזה. לכן הפונקציה **לא מחזורית**.");
    return no();
  }
  for (const s of far) {
    const n = sideLimit(f, v, s * Infinity, s);
    if (typeof n !== "number") continue;
    notes.aside("בודקים מה קורה באינסוף", `\\lim_{${v}\\to ${s > 0 ? "" : "-"}${INF}}${g.head}=${Number.isFinite(n) ? tex(rootAt(n).expr) : n > 0 ? INF : `-${INF}`}`);
    notes.tell("פונקציה מחזורית חוזרת שוב ושוב על אותם ערכים, ולכן אין לה גבול באינסוף (אלא אם היא קבועה). לכן הפונקציה **לא מחזורית**.");
    return no();
  }
  const ks = waves.map((w) => speed(w, v));
  if (ks.every((k): k is number => !!k)) {
    const each = waves.map((w, i) => periodRoot(own(w), ks[i]!));
    const odd = each.find((r) => !fraction(r.value / each[0].value, 40));
    // x outside the waves is another matter
    const bare = waves.reduce((e, w, i) => replacePart(e, w, num(0.3 + i / 7)), f);
    if (odd && !hasVariable(bare)) {
      notes.aside("המחזורים של שני החלקים", `T_1=${tex(each[0].expr)},\\qquad T_2=${tex(odd.expr)}`);
      notes.tell("היחס ביניהם הוא **לא מספר רציונלי**, ולכן אין מספר שהוא כפולה שלמה של שניהם. הפונקציה **לא מחזורית**.");
      return no();
    }
  }
  const grows = (h: (x: number) => number) => { const top = (a: number, b: number) => Math.max(...Array.from({ length: 4000 }, (_, i) => Math.abs(h(a + ((b - a) * i) / 4000)))); const [a, b] = [top(0, 30), top(3000, 3030)]; return Number.isFinite(a) && Number.isFinite(b) && b > 8 * a; };
  if (!conditions(f).length && grows(g.value)) {
    notes.tell("הפונקציה רציפה לכל $" + v + "$, ופונקציה רציפה ומחזורית היא תמיד **חסומה**: הערכים שלה הם רק הערכים של מחזור אחד. כאן הערכים גדלים בלי גבול, ולכן הפונקציה **לא מחזורית**.");
    return no();
  }
  const d = tidyDerivative(derivativeOf(f, v), v);
  if (!conditions(d).length && grows((x) => at(d, v, x))) {
    notes.aside("גוזרים. גם הנגזרת של פונקציה מחזורית היא מחזורית, ולכן חסומה", `${g.name === "y" ? "y'" : `${g.name}'(${v})`}=${tex(d)}`);
    notes.tell("כאן הנגזרת גדלה בלי גבול (הגלים נעשים צפופים יותר ויותר), ולכן הפונקציה **לא מחזורית**.");
    return no();
  }
  throw new NoWay("לא הוכרע אם הפונקציה מחזורית. צריך לבדוק ידנית");
}
