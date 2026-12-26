import { hasVariable } from "../analysis/poly";
import { integrate } from "../analysis/integrate";
import { quad } from "../analysis/quadrature";
import type { GraphSeed } from "../graph/seed";
import { bin, toLatex, type Expr } from "../investigate/expr";
import { COLORS, line, text, type Skeleton } from "../probability/shapes";
import type { Step } from "../linalg/answers";
import { at, isLong, Notes, NoWay, tex } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { conditions, edges } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { eq, number, pointTex, readFun, rootAt, valueAt, zerosOf, type Fun } from "../study/base";
import { drawSketch, windowOf, type Sketch } from "../study/sketch";
import { middle, spansOf, spanTex, table, type Span } from "../study/study";
import { shapeOf, type Turn } from "./shape";

/** What the graph of the derivative says about f. The derivative is a formula, or only its special points. */
export interface PrimeAsk {
  way: "formula" | "points";
  formula: string;
  zeros: string;
  turns: string;
  /** Points only: the sign before the first zero, when no turning point is given. */
  positive: boolean;
  /** A point of f, "2, 5" or empty. */
  through: string;
  /** 4 units: no second derivative, so nothing about where f bends. */
  noBends?: boolean;
}
export interface Concluded {
  question: string;
  steps: Step[];
  verified: boolean;
  /** The graph of the derivative, which is part of the question. */
  given: Skeleton[];
  /** The two graphs, one above the other. */
  sketch: Skeleton[];
  seed: GraphSeed | null;
  note?: string;
  /** What was found, for the tests and the summary. */
  facts: { max: Root[]; min: Root[]; saddles: Root[]; bends: Root[] };
}
const sign = (y: number) => (Math.abs(y) < 1e-10 ? 0 : Math.sign(y));
const samePlace = (a: Root, b: Root) => Math.abs(a.value - b.value) < 1e-7 * (1 + Math.abs(a.value));
const list = (xs: readonly Root[], v: string) => xs.map((x) => `$${v}=${tex(x.expr)}$`).join(", ");

export function conclude(ask: PrimeAsk): Concluded {
  const notes = new Notes();
  let verified = true;
  let fun: Fun;
  let zeros: Root[];
  let turns: Turn[] = [];
  let d: Expr | null = null;
  let ends: [number, number] | null = null;
  const known = ask.way === "points" && ask.turns.trim() !== "";
  if (ask.way === "formula") {
    // f'(x) = … is read like any other function
    const read = readFun(ask.formula.replace(/^\s*[a-zA-Z]\s*(?:'|\^\{?\\prime\}?|\\prime)\s*(?=\\left\(|\()/, "g").replace(/^\s*y\s*(?:'|\^\{?\\prime\}?)\s*=/, "y="));
    fun = read;
    d = read.f;
    notes.say("אפסי הנגזרת: שם הגרף של $f'$ חותך את ציר $x$ או נוגע בו", `${tex(d)}=0`);
    const z = zerosOf(d, fun, notes);
    verified &&= z.complete;
    zeros = z.roots.filter((r) => fun.defined(r.value));
    if (!zeros.length) notes.tell("הנגזרת לא מתאפסת בתחום ההגדרה.");
  } else {
    const s = shapeOf(ask.zeros, ask.turns, ask.positive);
    zeros = s.zeros;
    turns = s.turns;
    ends = [s.left, s.right];
    fun = { f: { t: "var", name: "x" }, v: "x", name: "f", head: "f(x)", trig: false, range: null, cuts: [], value: s.value, defined: () => true };
    if (zeros.length) notes.tell(`קוראים מהגרף את אפסי הנגזרת: ${list(zeros, "x")}. בנקודות האלה המשיק לגרף של $f$ אופקי.`);
    else notes.tell("הגרף של $f'$ לא חותך את ציר $x$, ולכן ל-$f$ אין נקודה עם משיק אופקי.");
  }
  const { v, value } = fun;
  const cuts = fun.cuts;
  const points = sortRoots([...cuts, ...zeros]);
  const spans = spansOf(fun, points);
  const good = (s: Span) => fun.defined(middle(s));
  const kindOf = (p: Root): "max" | "min" | "saddle" | null => {
    const [l, q] = [spans.find((s) => s.hi === p), spans.find((s) => s.lo === p)];
    if (!l || !q || !good(l) || !good(q)) return null;
    const [a, b] = [sign(value(middle(l))), sign(value(middle(q)))];
    return a > 0 && b < 0 ? "max" : a < 0 && b > 0 ? "min" : "saddle";
  };
  const mark = (s: Span, up: string, down: string) => (!good(s) ? "\\times" : sign(value(middle(s))) > 0 ? up : down);
  notes.aside("הסימן של $f'$ הוא הכיוון של $f$: מעל הציר $f$ עולה, ומתחתיו $f$ יורדת", table(fun, points, [
    { head: `f'(${v})`, at: (p) => (!fun.defined(p.value) ? "\\times" : "0"), on: (s) => mark(s, "+", "-") },
    { head: `f(${v})`, at: (p) => (!fun.defined(p.value) ? "\\times" : kindOf(p) === "max" || kindOf(p) === "min" ? `\\${kindOf(p)}` : " "), on: (s) => mark(s, "\\nearrow", "\\searrow") },
  ]));
  const joined = (ps: readonly Root[], g: (x: number) => number, want: number): Span[] => {
    const out: Span[] = [];
    for (const s of spansOf(fun, ps)) {
      if (!good(s) || sign(g(middle(s))) !== want) continue;
      const last = out[out.length - 1];
      if (last?.hi && last.hi === s.lo && fun.defined(last.hi.value)) last.hi = s.hi;
      else out.push({ ...s });
    }
    return out;
  };
  const write = (ss: Span[]) => (ss.length ? ss.map((s) => spanTex(s, v)).join("\\ \\lor\\ ") : "\\varnothing");
  notes.aside("תחומי עלייה של $f$: הגרף של $f'$ מעל ציר $x$", `\\nearrow:\\quad ${write(joined(points, value, 1))}`);
  notes.aside("תחומי ירידה של $f$: הגרף של $f'$ מתחת לציר $x$", `\\searrow:\\quad ${write(joined(points, value, -1))}`);
  const of = (k: string) => zeros.filter((z) => kindOf(points.find((p) => samePlace(p, z))!) === k);
  const facts: Concluded["facts"] = { max: of("max"), min: of("min"), saddles: of("saddle"), bends: [] };
  for (const z of facts.max) notes.tell(`ב-$${v}=${tex(z.expr)}$ הנגזרת עוברת מחיובית לשלילית, ולכן ל-$f$ יש שם **מקסימום**.`);
  for (const z of facts.min) notes.tell(`ב-$${v}=${tex(z.expr)}$ הנגזרת עוברת משלילית לחיובית, ולכן ל-$f$ יש שם **מינימום**.`);
  for (const z of facts.saddles) notes.tell(`ב-$${v}=${tex(z.expr)}$ הנגזרת מתאפסת אבל לא מחליפה סימן (הגרף רק נוגע בציר), ולכן זו **לא נקודת קיצון** של $f$, ${ask.noBends ? "אף שהמשיק שם אופקי" : "אלא פיתול עם משיק אופקי"}.`);

  // ---------- where the derivative turns, f bends ----------
  let bends: Root[] = [];
  let slope: (x: number) => number = () => NaN;
  if (ask.noBends) { /* the graph of f' is only read by its sign */ } else if (d) {
    const d2 = tidyDerivative(derivativeOf(d, v), v);
    slope = (x) => at(d2, v, x);
    if (!hasVariable(d2)) notes.tell(sign(slope(0)) ? `$f''$ היא המספר $${tex(d2)}$, ולכן $f'$ תמיד ${slope(0) > 0 ? "עולה" : "יורדת"}, ול-$f$ אין נקודות פיתול.` : "$f'$ קבועה, ולכן הגרף של $f$ ישר.");
    else {
      notes.aside("נקודות הקיצון של $f'$ הן נקודות הפיתול של $f$. גוזרים שוב", `f''(${v})=${tex(d2)}`);
      const top = d2.t === "neg" ? d2.a : d2;
      const flat = top.t === "bin" && top.op === "/" && !hasVariable(top.a);
      if (flat) notes.tell("המונה הוא מספר, ולכן השבר לא יכול להיות אפס, והסימן שלו נקבע לפי המכנה.");
      else notes.say("משווים לאפס", `${tex(d2)}=0`);
      const z = flat ? { roots: [], complete: true } : zerosOf(d2, fun, notes);
      verified &&= z.complete;
      const more = (fun.trig ? [] : (edges(conditions(d2), v) ?? [])).filter((r) => fun.defined(r.value));
      const all = sortRoots([...z.roots.filter((r) => fun.defined(r.value)), ...more]);
      const at2 = sortRoots([...cuts, ...all]);
      const parts = spansOf(fun, at2);
      bends = all.filter((p) => {
        const [l, q] = [parts.find((s) => s.hi && samePlace(s.hi, p)), parts.find((s) => s.lo && samePlace(s.lo, p))];
        return l && q && good(l) && good(q) && sign(slope(middle(l))) * sign(slope(middle(q))) < 0;
      });
      turns = bends.map((x): Turn => {
        const l = parts.find((s) => s.hi && samePlace(s.hi, x))!;
        return { x, y: valueAt(d!, v, x), kind: sign(slope(middle(l))) > 0 ? "max" : "min" };
      });
      curved(at2, slope);
    }
  } else if (known) {
    bends = turns.map((t) => t.x);
    // it rises to a maximum and falls after it
    slope = (x) => { const next = turns.find((t) => t.x.value > x); return (next ?? turns[turns.length - 1]).kind === (next ? "max" : "min") ? 1 : -1; };
    curved(bends, slope);
  } else notes.tell(zeros.length > 1 ? "בין כל שתי נקודות אפס סמוכות של $f'$ יש לה נקודת קיצון, ולכן ביניהן יש ל-$f$ **נקודת פיתול**. המקום המדויק לא ידוע בלי נקודות הקיצון של $f'$." : "בלי נקודות הקיצון של $f'$ אי אפשר לקבוע את נקודות הפיתול של $f$.");
  facts.bends = bends;

  function curved(ps: readonly Root[], g: (x: number) => number) {
    for (const t of turns) notes.tell(`ב-$${v}=${tex(t.x.expr)}$ יש ל-$f'$ ${t.kind === "max" ? "מקסימום" : "מינימום"}: היא עוברת מ${t.kind === "max" ? "עלייה לירידה" : "ירידה לעלייה"}, ולכן ל-$f$ יש שם **נקודת פיתול**.`);
    if (!turns.length) notes.tell("$f'$ לא משנה כיוון, ולכן ל-$f$ **אין נקודות פיתול**.");
    notes.aside("$f$ קעורה כלפי מעלה כאשר $f'$ עולה", `\\cup:\\quad ${write(joined(ps, g, 1))}`);
    notes.aside("$f$ קעורה כלפי מטה כאשר $f'$ יורדת", `\\cap:\\quad ${write(joined(ps, g, -1))}`);
  }

  // ---------- f itself ----------
  let base: { x: Root; y: Root } | null = null;
  if (ask.through.trim()) {
    const parts = ask.through.trim().replace(/^\(([\s\S]*)\)$/, "$1").split(/[,;:]/);
    if (parts.length !== 2) throw new NoWay("נקודה על הגרף של f כותבים בצורה (2, 5)");
    base = { x: number(parts[0], "x של הנקודה"), y: number(parts[1], "y של הנקודה") };
    if (!fun.defined(base.x.value)) throw new NoWay("הנקודה לא בתחום ההגדרה");
  }
  let F: Expr | null = null;
  if (d && base) {
    const found = integrate(d, v);
    if (found) {
      notes.aside("$f$ היא פונקציה קדומה של $f'$", `f(${v})=\\int ${/^-|[+-]/.test(tex(d).slice(1)) ? `\\left(${tex(d)}\\right)` : tex(d)}\\,d${v}=${tex(found.F)}+C`);
      const y0 = valueAt(found.F, v, base.x);
      const C = valueAt(bin("-", base.y.expr, found.F), v, base.x);
      notes.aside(`מציבים את הנקודה $${pointTex(base.x, base.y)}$`, `${tex(base.y.expr)}=${tex(y0.expr)}+C\\ \\Rightarrow\\ C${eq(C)}`);
      F = Math.abs(C.value) < 1e-12 ? found.F : C.value < 0 && C.expr.t === "neg" ? bin("-", found.F, C.expr.a) : C.expr.t === "num" && C.value < 0 ? bin("-", found.F, { t: "num", v: -C.value }) : bin("+", found.F, C.expr);
      notes.aside("ולכן", `f(${v})=${tex(F)}`);
      const probe = middle(spansOf(fun, cuts).find((s) => (!s.lo || s.lo.value < base!.x.value + 1e-9) && (!s.hi || s.hi.value > base!.x.value - 1e-9))!);
      verified &&= Math.abs(at(F, v, base.x.value) - base.y.value) < 1e-7 * (1 + Math.abs(base.y.value)) && Math.abs((at(F, v, probe + 1e-4) - at(F, v, probe - 1e-4)) / 2e-4 - value(probe)) < 1e-4 * (1 + Math.abs(value(probe)));
      for (const [xs, word] of [[facts.max, "מקסימום"], [facts.min, "מינימום"]] as const) for (const x of xs) { const y = valueAt(F, v, x); if (Number.isFinite(y.value)) notes.aside(`נקודת ה${word}`, `f\\left(${tex(x.expr)}\\right)${eq(y)}\\ \\Rightarrow\\ ${pointTex(x, y)}`); }
    }
  }

  // ---------- the check: f is built from the derivative, and looked at ----------
  const box = windowOf({ curves: [{ f: guarded }], points: [...zeros.map((z) => ({ x: z.value, y: 0 })), ...turns.map((t) => ({ x: t.x.value, y: t.y.value })), ...(base && F ? [{ x: base.x.value, y: 0 }] : [])] }, fun.range ? [fun.range.lo.value, fun.range.hi.value] : cuts.map((c) => c.value));
  if (ends) { box.left = ends[0]; box.right = ends[1]; }
  const f = build();
  for (const s of spans.filter(good)) {
    const [a, b] = [s.lo?.value ?? middle(s) - 1, s.hi?.value ?? middle(s) + 1];
    const xs = [0.2, 0.4, 0.6, 0.8].map((t) => a + (b - a) * t);
    if (xs.every(fun.defined)) for (let i = 1; i < 4; i++) verified &&= sign(quad(value, xs[i - 1], xs[i])) === sign(value(middle(s)));
  }

  const plain = (r: Root) => String(Number(r.value.toFixed(2))).replace("-", "−");
  const top: Sketch = {
    curves: [{ f: guarded, color: COLORS.sets[1], name: "f′" }], box, verticals: cuts.filter((c) => !fun.defined(c.value)).map((c) => c.value),
    points: [...zeros.map((z) => ({ x: z.value, y: 0, label: plain(z), below: true })), ...turns.filter((t) => Math.abs(t.y.value) > 1e-9).map((t) => ({ x: t.x.value, y: t.y.value, label: `(${plain(t.x)}, ${plain(t.y)})`, below: t.kind === "min" }))],
  };
  const special = [...facts.max.map((x) => ({ x, color: COLORS.sets[1], word: "max" })), ...facts.min.map((x) => ({ x, color: COLORS.sets[1], word: "min" })), ...[...bends, ...facts.saddles.filter((s) => !bends.some((b) => samePlace(b, s)))].map((x) => ({ x, color: COLORS.sets[2], word: "" }))];
  const low: Sketch = {
    curves: [{ f, color: COLORS.sets[0], name: "f" }], bare: !base, verticals: top.verticals,
    points: [
      ...special.filter((s) => Number.isFinite(f(s.x.value))).map((s) => ({ x: s.x.value, y: f(s.x.value), color: s.color, label: base && s.word ? `(${plain(s.x)}, ${plain(rootAt(f(s.x.value)))})` : s.word || undefined, below: s.word === "min" })),
      ...(base && !special.some((s) => samePlace(s.x, base!.x)) ? [{ x: base.x.value, y: base.y.value, label: `(${plain(base.x)}, ${plain(base.y)})` }] : []),
    ],
  };
  // a free constant: the graph is drawn around the axis, and the values of y mean nothing
  const own = windowOf(low);
  low.box = { ...own, left: box.left, right: box.right };
  const given = drawSketch(top);
  const [W, H] = [460, 340];
  const X = (x: number) => ((x - box.left) / (box.right - box.left)) * W;
  const links = special.map((s): Skeleton => line(X(s.x.value), 0, X(s.x.value), 2 * H + 80, { color: COLORS.grid, width: 1, dashed: true }));
  const shift = (list_: Skeleton[], by: number) => list_.map((s) => ({ ...s, y: (s.y as number) + by }) as Skeleton);
  const sketch = [...links, ...given, ...shift(drawSketch(low), H + 80), text(-34, 10, "f′", { size: 20, color: COLORS.sets[1] }), text(-34, H + 90, "f", { size: 20, color: COLORS.sets[0] })];

  const inX = (e: Expr) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  const about = d ? `$\\displaystyle f'(${v})=${tex(d)}$` : "";
  const parts = [
    `מצא את תחומי העלייה והירידה של $f$`, `מצא את שיעורי ה-$${v}$ של נקודות הקיצון של $f$ וקבע את סוגן`, ...(ask.noBends ? [] : [`מצא את שיעורי ה-$${v}$ של נקודות הפיתול של $f$ ואת תחומי הקעירות`]),
    ...(d && base ? [`ידוע שהגרף של $f$ עובר בנקודה $${pointTex(base.x, base.y)}$. מצא את $f(${v})$`] : []), `שרטט סקיצה של הגרף של $f$${!d && base ? `, אם ידוע שהוא עובר בנקודה $${pointTex(base.x, base.y)}$` : ""}`,
  ];
  return {
    question: `${d ? `נתונה הנגזרת של הפונקציה $f$: ${about}.` : "בציור מוצג הגרף של הנגזרת $f'(x)$."}\n${parts.map((p, i) => `${i + 1}. ${p}.`).join("\n")}`,
    steps: notes.steps, verified, given, sketch, facts,
    note: base ? undefined : "בלי נקודה על הגרף של f אפשר להזיז אותו למעלה ולמטה: הצורה ידועה, והגובה לא.",
    seed: d ? { expressions: [{ latex: `f'\\left(x\\right)=${inX(d)}`.replace("f'\\left(x\\right)", "y"), color: "#c74440" }, ...(F && !isLong(tex(F)) ? [{ latex: `f\\left(x\\right)=${inX(F)}`, color: "#2d70b3" }] : [])], bounds: box } : null,
  };

  function guarded(x: number) { return fun.defined(x) ? value(x) : NaN; }
  /** ∫f' over a grid, piece by piece. Every piece of the domain has its own constant, and it's zero when nothing is known. */
  function build(): (x: number) => number {
    const pieces = spansOf(fun, cuts.filter((c) => !fun.defined(c.value) || (fun.range && (samePlace(c, fun.range.lo) || samePlace(c, fun.range.hi))))).filter(good);
    const n = 600;
    const tables = pieces.map((s) => {
      const wide = box.right - box.left;
      const [a, b] = [s.lo ? s.lo.value + wide * 1e-4 : box.left, s.hi ? s.hi.value - wide * 1e-4 : box.right];
      const h = (b - a) / n;
      const ys = [0];
      for (let i = 0; i < n; i++) { const x = a + i * h; ys.push(ys[i] + (h / 6) * (value(x) + 4 * value(x + h / 2) + value(x + h))); }
      const read = (x: number) => { const t = Math.min(n - 1e-9, Math.max(0, (x - a) / h)); const i = Math.floor(t); return ys[i] + (ys[i + 1] - ys[i]) * (t - i); };
      const inside = base && base.x.value >= a - 1e-9 && base.x.value <= b + 1e-9;
      const c = inside ? base!.y.value - read(base!.x.value) : -(Math.min(...ys.filter(Number.isFinite)) + Math.max(...ys.filter(Number.isFinite))) / 2;
      return { a, b, read: (x: number) => read(x) + c };
    });
    return (x) => (F ? (fun.defined(x) ? at(F, v, x) : NaN) : tables.find((t) => x >= t.a - 1e-9 && x <= t.b + 1e-9)?.read(x) ?? NaN);
  }
}
