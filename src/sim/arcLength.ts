import { quad } from "../analysis/quadrature";
import { lengthOf, readPath } from "../fields/common";
import { need, nice } from "../draw/nice";
import { bin, derive, evaluate, num, toNotebook, type Expr } from "../investigate/expr";
import { simplify } from "../analysis/simplify";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, exactly, planeOf, plain, rounded, toY, typed, type Box, type Fn, type Plane } from "./plane";
import { cached } from "./surfaces";
import { dot, formula, INK, line, ltr, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** The length of a curve as the limit of broken lines: n chords, one of them enlarged as a right triangle, and the length for every n. */
type State = { kind: string; f: string; from: string; to: string; n: number; pick: number; stage: number };

const CURVE: Box = { x: 14, y: 8, w: 376, h: 290 };
const TRIANGLE: Box = { x: 404, y: 8, w: 228, h: 166 };
const LENGTHS: Box = { x: 432, y: 206, w: 200, h: 92 };
const MOST = 40;
/** While it plays, n grows between whole numbers. */
const whole = (s: State) => Math.min(MOST, Math.max(1, Math.floor(s.n + 1e-9)));
const r = String.raw;
const EXAMPLES: Example<State>[] = [
  { title: "y = x² מ-0 עד 2", state: { kind: "graph", f: "f(x)=x^2", from: "0", to: "2" } },
  { title: "y = sin x, גל שלם", state: { kind: "graph", f: r`f(x)=\sin x`, from: "0", to: "2π" } },
  { title: "חצי מעגל", state: { kind: "graph", f: r`f(x)=\sqrt{1-x^2}`, from: "-1", to: "1" } },
  { title: "y = x√x, אורך מדויק", state: { kind: "graph", f: r`f(x)=x\sqrt{x}`, from: "0", to: "4" } },
  { title: "שרשרת תלויה, cosh x", state: { kind: "graph", f: r`f(x)=\cosh x`, from: "-1", to: "1" } },
  { title: "פרמטרי: מעגל", state: { kind: "path", f: r`(\cos t,\sin t)`, from: "0", to: "2π" } },
  { title: "פרמטרי: ציקלואידה", state: { kind: "path", f: r`(t-\sin t,1-\cos t)`, from: "0", to: "2π" } },
  { title: "פרמטרי: אליפסה", state: { kind: "path", f: r`(3\cos t,2\sin t)`, from: "0", to: "2π" } },
  { title: "פרמטרי: ספירלה", state: { kind: "path", f: r`(t\cos t,t\sin t)`, from: "0", to: "4π" } },
];

interface Known { /** The place at a part of the way, from 0 to 1. */ at: (part: number) => P; /** The curve. */ ps: P[]; length: number; /** The length of n chords, from n = 1. */ sums: number[]; plane: Plane; name: string; formulas: string[] }
const known = cached<Known>();
const far = (a: P, b: P) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const chords = (at: (part: number) => P, n: number) => {
  let [sum, last] = [0, at(0)];
  for (let i = 1; i <= n; i++) { const next = at(i / n); sum += far(last, next); last = next; }
  return sum;
};
const square = (e: Expr) => bin("^", e, num(2));

const look = (s: State): Known => known([s.kind, s.f, s.from, s.to].join("|"), () => {
  const [from, to] = [need(s.from, "מ-"), need(s.to, "עד")];
  if (!(from < to)) throw new Error("הטווח צריך להיות מהקטן לגדול");
  const graph = s.kind === "graph";
  let [at, speed]: [(t: number) => P, Fn] = [() => [0, 0], () => 0];
  let [name, under, v] = ["", "", "t"];
  if (graph) {
    const c = compile(typed(s.f));
    v = c.v;
    at = (x) => [x, c.f(x)];
    speed = (x) => Math.hypot(1, c.df(x));
    name = `y=${toNotebook(c.expr)}`;
    const slope = simplify(c.dexpr, { [v]: (from + to) / 2 });
    under = `1+${toNotebook(simplify(square(slope), { [v]: (from + to) / 2 }))}`;
  } else {
    const [x, y] = readPath(s.f, 2);
    const [dx, dy] = [derive(x, "t"), derive(y, "t")];
    at = (t) => [evaluate(x, { t }), evaluate(y, { t })];
    speed = (t) => Math.hypot(evaluate(dx, { t }), evaluate(dy, { t }));
    name = `(x,y)=\\left(${toNotebook(x)},\\ ${toNotebook(y)}\\right)`;
    under = toNotebook(lengthOf([dx, dy], { t: from + 0.37 * (to - from) }).square);
  }
  const on = (part: number) => at(from + (to - from) * part);
  const ps = Array.from({ length: 401 }, (_, i) => on(i / 400));
  if (!ps.every(([x, y]) => Number.isFinite(x + y))) throw new Error("העקומה לא מוגדרת בכל הטווח");
  const [fine, exact] = [chords(on, 20000), quad(speed, from, to)];
  // past a place where it runs off to infinity, more chords only make it longer
  if ([7001, 10000].some((n) => Math.abs(chords(on, n) - fine) > 1e-3 * fine)) throw new Error("האורך לא מתייצב: כנראה שהעקומה שואפת לאינסוף בתוך הטווח");
  // where the slope is infinite at an end the integral is less exact than the broken line
  const length = Math.abs(exact - fine) < 1e-4 * (1 + fine) ? exact : fine;
  const [x0, x1, y0, y1] = [Math.min(...ps.map((p) => p[0])), Math.max(...ps.map((p) => p[0])), Math.min(...ps.map((p) => p[1])), Math.max(...ps.map((p) => p[1]))];
  // the same unit on both axes, or the lengths on the picture would lie
  const ratio = CURVE.w / CURVE.h;
  const high = Math.max((y1 - y0) * 1.2, ((x1 - x0) * 1.12) / ratio, 0.2);
  const [cx, cy] = [(x0 + x1) / 2, (y0 + y1) / 2];
  const ends = `_{${nearly(from)}}^{${nearly(to)}}`;
  const d = String.raw`\Delta `;
  return {
    at: on, ps, length, name,
    sums: Array.from({ length: MOST }, (_, i) => chords(on, i + 1)),
    plane: planeOf(cx - (high * ratio) / 2, cx + (high * ratio) / 2, cy - high / 2, cy + high / 2, CURVE),
    formulas: graph ? [
      `\\sqrt{(${d}x)^2+(${d}y)^2}=\\sqrt{1+\\left(\\frac{${d}y}{${d}x}\\right)^2}\\ ${d}x`,
      `\\ell\\approx\\sum_{i=1}^{n}\\sqrt{1+\\left(\\frac{${d}y_i}{${d}x}\\right)^2}\\ ${d}x`,
      `\\ell=\\int${ends}\\sqrt{1+\\left(f'(${v})\\right)^2}\\,d${v}=\\int${ends}\\sqrt{${under}}\\,d${v}`,
    ] : [
      `\\sqrt{(${d}x)^2+(${d}y)^2}=\\sqrt{\\left(\\frac{${d}x}{${d}t}\\right)^2+\\left(\\frac{${d}y}{${d}t}\\right)^2}\\ ${d}t`,
      `\\ell\\approx\\sum_{i=1}^{n}\\sqrt{\\left(\\frac{${d}x_i}{${d}t}\\right)^2+\\left(\\frac{${d}y_i}{${d}t}\\right)^2}\\ ${d}t`,
      `\\ell=\\int${ends}\\sqrt{x'(t)^2+y'(t)^2}\\,dt=\\int${ends}\\sqrt{${under}}\\,dt`,
    ],
  };
});
const nearly = (v: number) => nice(v, 2).latex;

export const arcLength: Sim<State> = {
  id: "arc-length",
  title: "אורך עקומה בקווים שבורים",
  about: "מחלקים את העקומה לקטעים ישרים, וסכום האורכים שלהם מתקרב לאורך שלה. משולש אחד מוגדל מראה מאיפה בא השורש שבנוסחה",
  play: "מגדיל את מספר הקטעים",
  initial: { kind: "graph", f: "f(x)=x^2", from: "0", to: "2", n: 4, pick: 1, stage: 0 },
  draw(s, shown) {
    const k = look(s);
    const n = whole(s);
    const { X, Y } = k.plane;
    const on = (p: P): P => [X(p[0]), Y(p[1])];
    const place = (i: number) => k.at(i / n);
    const corners = Array.from({ length: n + 1 }, (_, i) => place(i));
    const pick = Math.min(s.pick, n - 1);
    const [a, b] = [corners[pick], corners[pick + 1]];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    const curve = k.ps.map(on);
    // the enlarged triangle, in its own scale
    const { x: tx, y: ty, w, h } = TRIANGLE;
    const scale = Math.min((w - 124) / (Math.abs(dx) || 1e-9), (h - 74) / (Math.abs(dy) || 1e-9));
    const out = dx >= 0 ? 1 : -1;
    // room for Δy beside the triangle
    const [cx, cy] = [tx + w / 2 - 40 * out, ty + h / 2 + 4];
    const big = ([x, y]: P): P => [cx + (x - (a[0] + b[0]) / 2) * scale, cy - (y - (a[1] + b[1]) / 2) * scale];
    const [A, B, C] = [big(a), big(b), big([b[0], a[1]])];
    const arc = Array.from({ length: 61 }, (_, i) => big(k.at((pick + i / 60) / n)));
    const flat = Math.abs(dy) * scale < 2 || Math.abs(dx) * scale < 2;
    const down = B[1] <= A[1] ? 1 : -1;
    // the length for every n
    const [low, high] = [Math.min(...k.sums), Math.max(...k.sums, k.length)];
    const pad = (high - low || 1) * 0.15;
    const table = planeOf(0, MOST + 1, low - pad, high + pad, LENGTHS);
    const seen = shown("length");
    return {
      svg: [
        axes(k.plane),
        clipped([
          poly(curve, { color: "#74c0fc", width: 4 }),
          poly(corners.map(on), { color: INK.red, width: 2.2 }),
          ...corners.map((p) => dot(on(p), INK.red, n > 20 ? 2.5 : 3.5)),
          line(on(a), on(b), { color: INK.orange, width: 5 }),
        ].join(""), CURVE),
        rect(tx, ty, w, h, { color: INK.grid, width: 1.5 }),
        clipped([
          poly(arc, { color: "#74c0fc", width: 3 }),
          flat ? "" : line(A, C, { color: INK.green, width: 2.5 }) + line(C, B, { color: INK.purple, width: 2.5 }),
          line(A, B, { color: INK.orange, width: 3.5 }),
          flat ? "" : text((A[0] + C[0]) / 2, C[1] + 13 * down, `Δx = ${plain(dx)}`, { size: 14, color: INK.green }) + text(C[0] + 8 * out, (B[1] + C[1]) / 2, `Δy = ${plain(dy)}`, { size: 14, color: INK.purple, anchor: out > 0 ? "start" : "end" }),
        ].join(""), TRIANGLE),
        text(tx + w - 6, ty + 13, `הקטע ה-${ltr(String(pick + 1))} מוגדל, אורכו ${ltr(plain(far(a, b)))}`, { size: 14, color: INK.orange, anchor: "end" }),
        text(LENGTHS.x + LENGTHS.w / 2, LENGTHS.y - 14, `סכום ${ltr(String(n))} קטעים: ${ltr(plain(k.sums[n - 1]))}`, { size: 15, bold: true, color: INK.red }),
        axes(table, 3),
        clipped([
          seen ? line([LENGTHS.x, table.Y(k.length)], [LENGTHS.x + LENGTHS.w, table.Y(k.length)], { color: INK.blue, width: 2, dashed: true }) : "",
          ...k.sums.slice(0, n).map((v, i) => dot([table.X(i + 1), table.Y(v)], i + 1 === n ? INK.red : "#ffa8a8", i + 1 === n ? 5 : 3)),
        ].join(""), LENGTHS),
        formula(24, 12, k.name, INK.blue, 16),
        formula(24, 326, k.formulas[s.stage] ?? k.formulas[0], INK.line, 17),
      ].join(""),
      handles: [{ id: "pick", label: "הקטע שמוגדל", x: X((a[0] + b[0]) / 2), y: Y((a[1] + b[1]) / 2), color: INK.orange }],
      facts: [
        { id: "length", label: "האורך של העקומה", value: exactly(k.length) },
        { id: "gap", label: "כמה חסר לסכום", value: rounded(k.length - k.sums[n - 1], 4) },
      ],
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["kind", "f", "from", "to"], "עקומה שלי"),
    { kind: "choice", label: "סוג", value: s.kind, options: [["graph", "גרף y = f(x)"], ["path", "פרמטרית"]], set: (kind) => (kind === s.kind ? s : { ...s, ...EXAMPLES[kind === "path" ? 5 : 0].state, kind }) },
    { kind: "text", label: s.kind === "path" ? "(x(t), y(t))" : "f(x)", value: s.f, wide: true, set: (f) => ({ ...s, f }) },
    { kind: "text", label: "מ-", value: s.from, set: (from) => ({ ...s, from }) },
    { kind: "text", label: "עד", value: s.to, set: (to) => ({ ...s, to }) },
    { kind: "slider", label: "כמה קטעים", value: whole(s), text: String(whole(s)), min: 1, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "tools", label: "הנוסחה", value: String(s.stage), options: [["0", "קטע אחד"], ["1", "הסכום"], ["2", "האינטגרל"]], set: (stage) => ({ ...s, stage: Number(stage) }) },
  ],
  drag(s, _, px, py) {
    const k = look(s);
    const at: P = [k.plane.toX(px), toY(k.plane, py)];
    const middle = (i: number): P => { const [a, b] = [i, i + 1].map((j) => k.at(j / whole(s))); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
    let pick = 0;
    for (let i = 1; i < whole(s); i++) if (far(middle(i), at) < far(middle(pick), at)) pick = i;
    return { ...s, pick };
  },
  start: (s) => (s.n >= MOST ? { ...s, n: 1 } : s),
  step: (s, dt) => { const n = s.n + 4 * dt; return n >= MOST ? { state: { ...s, n: MOST }, done: true } : { state: { ...s, n }, done: false }; },
};
