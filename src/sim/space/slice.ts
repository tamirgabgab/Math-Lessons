import { exact } from "../../analysis/exact";
import { quadBent } from "../../analysis/quadrature";
import { bound } from "../../draw/nice";
import { evaluate, num, substitute, toNotebook, type Expr } from "../../investigate/expr";
import { dot as product, type V3 } from "../../spatial/common";
import { readIn } from "../../stats/read";
import { between, checkRegion, innerOf, readSide, sideAt, type Region } from "../../stats/region";
import { pickExample, type Example } from "../examples";
import { axes, clipped, exactly, planeOf, plain, snap, toY, typed, type Box } from "../plane";
import { cached, SHADES } from "../surfaces";
import { dot, formula, INK, line, ltr, poly, rect, text, type P } from "../svg";
import type { Sim } from "../types";
import { looks, turned, viewOf } from "./view";

/**
 * A conditional density as a slice: the surface f(x, y) is cut at X = x, and the slice divided by its own area is the density of Y given X = x.
 * `given` is the variable that is known, and `part` is where it is, as a part of its range.
 */
type State = { kind: string; f: string; outer: string; a: string; b: string; low: string; high: string; rho: number; given: string; part: number; az: number; el: number };
type V = "x" | "y";

const MAP: Box = { x: 412, y: 26, w: 220, h: 158 };
const CUT: Box = { x: 412, y: 222, w: 220, h: 142 };
const SIDE: Box = { x: 34, y: 286, w: 340, h: 78 };
const TALL = 1.1;
const CELLS = 20;
const FRONT = { az: -58, el: 26 };
const r = String.raw;
const ONE = { a: "0", b: "1" };
const EXAMPLES: Example<State>[] = [
  { title: "ריבוע: x + y", state: { kind: "own", f: "x+y", outer: "x", ...ONE, low: "0", high: "1" } },
  { title: "ריבוע, בלתי תלויים: 4xy", state: { kind: "own", f: "4xy", outer: "x", ...ONE, low: "0", high: "1" } },
  { title: "משולש: 2 כש-0 < x < y < 1", state: { kind: "own", f: "2", outer: "x", ...ONE, low: "x", high: "1" } },
  { title: "משולש: 8xy כש-0 < y < x < 1", state: { kind: "own", f: "8xy", outer: "x", ...ONE, low: "0", high: "x" } },
  { title: "עיגול, צפיפות אחידה", state: { kind: "own", f: r`\frac{1}{\pi}`, outer: "x", a: "-1", b: "1", low: "-√(1-x^2)", high: "√(1-x^2)" } },
  { title: "e⁻ʸ כש-0 < x < y", state: { kind: "own", f: "e^{-y}", outer: "x", a: "0", b: "∞", low: "x", high: "∞" } },
  { title: "קבוע חסר: cx²y בריבוע", state: { kind: "own", f: "cx^2y", outer: "x", ...ONE, low: "0", high: "1" } },
  { title: "נורמלית דו־ממדית", state: { kind: "normal", rho: 0.7 } },
];

interface Known {
  /** The density, 0 outside the region. */
  f: (x: number, y: number) => number;
  /** Where a line is inside the region. */
  parts: (v: V, at: number) => [number, number][];
  /** The area of a slice: the density of the known variable. */
  area: (v: V, at: number) => number;
  /** The mean of the other one. */
  mean: (v: V, at: number, area: number) => number;
  /** What is drawn: a variable without an end stops where almost nothing is left. */
  range: Record<V, [number, number]>;
  top: number;
  tex: string;
  /** What the density was multiplied by, so that the whole volume is 1. */
  note: string;
}
const known = cached<Known>();
const keyOf = (s: State) => (s.kind === "normal" ? `normal|${s.rho}` : [s.f, s.outer, s.a, s.b, s.low, s.high].join("|"));

const look = (s: State): Known => known(keyOf(s), () => {
  const { g, R, tex, note } = s.kind === "normal" ? normal(s.rho) : own(s);
  const { outer: u, a, b } = R;
  const at = (U: number, W: number) => g(...inOrder(u, U, W));
  const ends = (U: number) => endsAt(R, U);
  const inside = (U: number, W: number) => { const [l, h] = ends(U); return U > a && U < b && l < W && W < h; };
  /** The values of the outer variable where a line of the inner one is inside the region. */
  const across = (W: number): [number, number][] => {
    const N = 300;
    const T = (i: number) => (i === 0 ? a : i === N ? b : between(a, b, i / N));
    const edge = (p: number, q: number) => { const was = inside(p, W); for (let k = 0; k < 40; k++) { const m = (p + q) / 2; if (inside(m, W) === was) p = m; else q = m; } return (p + q) / 2; };
    const out: [number, number][] = [];
    let from: number | null = null;
    for (let i = 1; i < N; i++) {
      const now = inside(T(i), W);
      if (now && from === null) from = Number.isFinite(T(i - 1)) ? edge(T(i - 1), T(i)) : a;
      if (!now && from !== null) { out.push([from, edge(T(i - 1), T(i))]); from = null; }
    }
    return from === null ? out : [...out, [from, Number.isFinite(b) ? edge(T(N - 1), b) : b]];
  };
  const parts = (v: V, value: number) => (v === u ? (value > a && value < b ? [ends(value)] : []) : across(value));
  /** Σ f, or Σ w·f, over a slice. */
  const sum = (v: V, value: number, by: (w: number) => number) => parts(v, value).reduce((all, [p, q]) => all + quadBent((w) => by(w) * (v === u ? at(value, w) : at(w, value)), p, q), 0);
  const area = (v: V, value: number) => sum(v, value, () => 1);
  const mean = (v: V, value: number, area: number) => sum(v, value, (w) => w) / area;
  const w = innerOf(u);
  const heights = Array.from({ length: 39 }, (_, i) => ends(between(a, b, (i + 1) / 40)));
  // at an end where a side runs off to infinity, so does the region
  const sides = [...heights.flat(), ...ends(a), ...ends(b)].filter((t) => !Number.isNaN(t));
  const whole = { [u]: [a, b], [w]: [Math.min(...sides), Math.max(...sides)] } as Record<V, [number, number]>;
  const drawn = (v: V): [number, number] => {
    const [lo, hi] = whole[v];
    if (Number.isFinite(lo) && Number.isFinite(hi)) return [lo, hi];
    const all = Array.from({ length: 99 }, (_, i) => between(lo, hi, (i + 1) / 100)).map((t) => ({ t, m: area(v, t) }));
    const enough = all.filter(({ m }) => m > 0.02 * Math.max(...all.map((x) => x.m)));
    return [Number.isFinite(lo) ? lo : enough[0].t, Number.isFinite(hi) ? hi : enough[enough.length - 1].t];
  };
  const range = { x: drawn("x"), y: drawn("y") };
  const f = (x: number, y: number) => (inside(...inOrder(u, x, y)) ? g(x, y) : 0);
  const all: number[] = [];
  for (let i = 0; i <= 24; i++) for (let j = 0; j <= 24; j++) { const z = f(inRange(range.x, (i + 0.01) / 24.02), inRange(range.y, (j + 0.01) / 24.02)); if (z > 0) all.push(z); }
  all.sort((p, q) => p - q);
  // one that runs off to infinity doesn't flatten the rest
  const top = Math.min(all[all.length - 1], 4 * all[Math.floor(all.length * 0.9)]);
  return { f, parts, area, mean, range, top, tex, note };
});
const inRange = ([lo, hi]: [number, number], t: number) => lo + (hi - lo) * t;

function normal(rho: number) {
  const q = 1 - rho * rho;
  const g = (x: number, y: number) => Math.exp(-(x * x - 2 * rho * x * y + y * y) / (2 * q)) / (2 * Math.PI * Math.sqrt(q));
  const R: Region = { outer: "x", a: -Infinity, b: Infinity, low: -Infinity, high: Infinity };
  return { g, R, note: "", tex: r`(X,Y)\sim N,\ \ \mu=0,\ \sigma=1,\ \rho=${rho}` };
}
function own(s: State) {
  const { e: raw, parameters } = readIn(typed(s.f), ["x", "y"], "parameters");
  if (parameters.length > 1) throw new Error("בצפיפות יכול להיות קבוע אחד, והאתר מוצא אותו");
  const [letter] = parameters;
  const u = s.outer as V;
  const w = innerOf(u);
  const R: Region = { outer: u, a: bound(s.a, `הגבול של ${u}`), b: bound(s.b, `הגבול של ${u}`), low: readSide(s.low, `הגבול התחתון של ${w}`, u), high: readSide(s.high, `הגבול העליון של ${w}`, u) };
  checkRegion(R);
  const at = (e: Expr, U: number, W: number) => { const [x, y] = inOrder(u, U, W); return evaluate(e, { x, y }); };
  const spots = Array.from({ length: 92 }, (_, i): [number, number] => { const U = between(R.a, R.b, (1 + (i % 23)) / 24); return [U, between(...endsAt(R, U), [0.03, 0.3, 0.6, 0.97][Math.floor(i / 23)])]; });
  const volumeOf = (e: Expr) => quadBent((U) => quadBent((W) => at(e, U, W), ...endsAt(R, U)), R.a, R.b);
  const none = "האינטגרל על התחום הוא לא מספר חיובי סופי, ולכן זו לא צפיפות";
  let [e, constant] = [raw, 0];
  if (letter) {
    const [zero, one, two] = [0, 1, 2].map((c) => substitute(raw, letter, num(c)));
    // the volume is V₀ + c(V₁ − V₀) only when the letter stands as it is
    if (spots.some((p) => { const [a, b, c] = [zero, one, two].map((x) => at(x, ...p)); return !(Math.abs(a + c - 2 * b) < 1e-9 * (1 + Math.abs(b))); })) throw new Error(`הקבוע ${letter} יכול רק לכפול ביטוי, למשל ${letter}x²y או x+${letter}y`);
    const [v0, v1] = [volumeOf(zero), volumeOf(one)];
    constant = (1 - v0) / (v1 - v0);
    if (!Number.isFinite(constant)) throw new Error(none);
    e = substitute(raw, letter, num(constant));
  }
  if (!spots.every((p) => at(e, ...p) >= 0)) throw new Error("הצפיפות צריכה להיות מוגדרת ולא שלילית בכל התחום");
  if (letter) return { g: (x: number, y: number) => evaluate(e, { x, y }), R, tex: `f(x,y)=${toNotebook(raw)},\\ \\ ${letter}=${exact(constant).latex}`, note: "" };
  const volume = volumeOf(e);
  if (!(volume > 1e-9)) throw new Error(none);
  const off = Math.abs(volume - 1) > 1e-6;
  const c = off ? 1 / volume : 1;
  return { g: (x: number, y: number) => c * evaluate(e, { x, y }), R, tex: off ? `f(x,y)=${exact(c).latex}\\cdot\\left(${toNotebook(e)}\\right)` : `f(x,y)=${toNotebook(e)}`, note: off ? `האינטגרל של מה שהוקלד הוא ${ltr(exactly(volume))} ולא 1, ולכן הצפיפות הוכפלה ב-${ltr(exactly(c))}.` : "" };
}

const STEPS = 90;
const paths = cached<{ at: number; parts: [number, number][]; area: number }[]>();
const curves = cached<P[]>();
/** The slice in every place. */
const pathOf = (s: State) => paths(`${keyOf(s)}|${s.given}`, () => {
  const k = look(s);
  const v = s.given as V;
  return Array.from({ length: STEPS + 1 }, (_, i) => { const at = inRange(k.range[v], 0.004 + (0.992 * i) / STEPS); return { at, parts: k.parts(v, at), area: k.area(v, at) }; });
});
/** The mean in every place, which is calculated only when it's shown. */
const meansOf = (s: State) => curves(`${keyOf(s)}|${s.given}`, () => pathOf(s).filter((c) => c.area > 0).map((c): P => [c.at, look(s).mean(s.given as V, c.at, c.area)]).filter(([, mean]) => Number.isFinite(mean)));

/** A little more than the range on both sides, and below also room for the numbers. */
const pad = ([lo, hi]: [number, number], below = 0.12): [number, number] => [lo - (hi - lo) * below, hi + (hi - lo) * 0.12];
const mapPlane = (k: Known) => planeOf(...pad(k.range.x), ...pad(k.range.y, 0.2), MAP);
const held = (part: number) => Math.min(0.98, Math.max(0.02, part));
const valueOf = (s: State) => Number(inRange(look(s).range[s.given as V], s.part).toPrecision(9));

export const slice: Sim<State> = {
  id: "slice",
  title: "התפלגות מותנית כפרוסה",
  about: "חותכים את הצפיפות המשותפת במקום שבו X ידוע. הפרוסה, אחרי שמחלקים אותה בשטח שלה, היא הצפיפות של Y בהינתן X",
  play: "מעביר את החתך מקצה לקצה",
  initial: { kind: "own", f: "x+y", outer: "x", ...ONE, low: "0", high: "1", rho: 0.7, given: "x", part: 0.3, ...FRONT },
  draw(s, shown) {
    const k = look(s);
    const v = s.given as V;
    const w = innerOf(v);
    const [G, O] = [v.toUpperCase(), w.toUpperCase()];
    const at = valueOf(s);
    const [parts, area] = [k.parts(v, at), k.area(v, at)];
    const mean = k.mean(v, at, area);
    const point = (V: number, W: number) => inOrder(v, V, W);
    const seen = (ends: readonly number[]) => ends.map((e) => clampTo(k.range[w], e));
    const path = pathOf(s);

    // ---------- the surface ----------
    const { x: X, y: Y } = k.range;
    const box = (x: number, y: number, z: number): V3 => [(2 * (x - X[0])) / (X[1] - X[0]) - 1, (2 * (y - Y[0])) / (Y[1] - Y[0]) - 1, (Math.min(1, z / k.top) - 0.5) * TALL];
    const cam = viewOf(s, [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z): V3 => [x, y, (z * TALL) / 2]))), 150, [196, 146]);
    const to = (x: number, y: number, z: number) => cam.to(box(x, y, z));
    const cutAt = box(...point(at, 0), 0)[v === "x" ? 0 : 1];
    const near = Math.sign(cam.eye[v === "x" ? 0 : 1]);
    // cells between the lines of the known variable, so that the cut never crosses one, and they end where the region ends
    const lines = [...Array.from({ length: CELLS + 1 }, (_, i) => inRange(k.range[v], i / CELLS)).filter((t) => Math.abs(t - at) > 1e-9), at].sort((p, q) => p - q);
    const small = (k.range[v][1] - k.range[v][0]) * 1e-4;
    const cells = lines.slice(1).flatMap((next, i) => {
      const [p, q] = [lines[i] + small, next - small];
      const [one, two] = [k.parts(v, p), k.parts(v, q)];
      if (one.length !== two.length) return [];
      return one.flatMap((from, j) => Array.from({ length: CELLS }, (_, n) => {
        const place = (V: number, ends: [number, number], t: number): [number, number, number] => { const [lo, hi] = seen(ends); const [x, y] = point(V, lo + (hi - lo) * (1e-4 + 0.9998 * t)); return [x, y, k.f(x, y)]; };
        const ps = [place(p, from, n / CELLS), place(p, from, (n + 1) / CELLS), place(q, two[j], (n + 1) / CELLS), place(q, two[j], n / CELLS)];
        const high = ps.reduce((sum, c) => sum + c[2], 0) / 4 / k.top;
        const inBox = ps.map((c) => box(...c));
        const middle = [0, 1, 2].map((c) => inBox.reduce((sum, c3) => sum + c3[c], 0) / 4) as unknown as V3;
        return { ps: inBox.map(cam.to), depth: product(middle, cam.eye), front: (middle[v === "x" ? 0 : 1] - cutAt) * near > 0, color: SHADES[Math.max(0, Math.min(SHADES.length - 1, Math.floor(high * SHADES.length)))] };
      }));
    }).sort((p, q) => p.depth - q.depth);
    const skin = (front: boolean) => cells.filter((c) => c.front === front).map((c) => poly(c.ps, { color: "#ffffff", width: 0.5, fill: c.color, opacity: front ? 0.3 : 0.85 }, true)).join("");
    const floor = poly([[X[0], Y[0]], [X[1], Y[0]], [X[1], Y[1]], [X[0], Y[1]]].map(([x, y]) => to(x, y, 0)), { color: INK.soft, width: 1.3 }, true);
    const shape = parts.map((ends): [number, number][] => { const [p, q] = seen(ends); return Array.from({ length: 81 }, (_, i) => { const W = p + (q - p) * (1e-4 + (0.9998 * i) / 80); return [W, k.f(...point(at, W))]; }); });
    const wall = shape.map((ps) => poly([to(...point(at, ps[0][0]), 0), ...ps.map(([W, z]) => to(...point(at, W), z)), to(...point(at, ps[80][0]), 0)], { color: INK.purple, width: 2.5, fill: INK.purple, opacity: 0.55 }, true)).join("");

    // ---------- the map ----------
    const map = mapPlane(k);
    const on = (V: number, W: number): P => { const [x, y] = point(V, W); return [map.X(x), map.Y(y)]; };
    const region = path.slice(1).flatMap((q, i) => (path[i].parts.length === q.parts.length ? q.parts.map((ends, j) => { const [[a, b], [c, d]] = [seen(path[i].parts[j]), seen(ends)]; return poly([on(path[i].at, a), on(path[i].at, b), on(q.at, d), on(q.at, c)], { color: "#d0ebff", width: 0.8, fill: "#d0ebff" }, true); }) : [])).join("");
    const ends = [on(at, pad(k.range[w])[0]), on(at, pad(k.range[w])[1])];
    const known2 = shown("mean") && Number.isFinite(mean);

    // ---------- the slice and what it is divided by ----------
    const tallest = Math.max(...shape.flat().map(([, z]) => z), 1e-9);
    const cutPlane = planeOf(...pad(k.range[w]), -0.22 * Math.max(tallest, tallest / area), 1.12 * Math.max(tallest, tallest / area), CUT);
    const graph = (scale: number, color: string, fill: number) => shape.map((ps) => poly([[cutPlane.X(ps[0][0]), cutPlane.Y(0)], ...ps.map(([W, z]): P => [cutPlane.X(W), cutPlane.Y(z * scale)]), [cutPlane.X(ps[80][0]), cutPlane.Y(0)]], { color, width: 2.5, fill: fill ? color : "none", opacity: fill || 1 }, true)).join("");
    const highest = Math.max(...path.map((c) => c.area).filter(Number.isFinite).sort((p, q) => p - q).slice(0, -2));
    const side = planeOf(...pad(k.range[v]), -0.4 * highest, 1.15 * highest, SIDE);
    const areaPath = path.filter((c) => c.area > 0).map((c): P => [side.X(c.at), side.Y(c.area)]);
    const name = `${G} = ${plain(at)}`;
    return {
      svg: [
        floor, skin(false), wall, skin(true),
        ...([["x", to(inRange(X, 0.5), Y[0] - (Y[1] - Y[0]) * 0.12, 0)], ["y", to(X[1] + (X[1] - X[0]) * 0.12, inRange(Y, 0.5), 0)]] as [string, P][]).map(([t, p]) => text(...p, t, { size: 18, color: INK.soft })),
        formula(10, 6, k.tex, INK.line, 17),

        clipped(region + axes(map, 3) + [
          known2 ? poly(meansOf(s).map(([V, mean]) => on(V, mean)), { color: INK.orange, width: 2.5 }) : "",
          line(ends[0], ends[1], { color: INK.purple, width: 3 }),
          known2 ? dot(on(at, mean), INK.orange, 6) : "",
        ].join(""), MAP),
        rect(MAP.x, MAP.y, MAP.w, MAP.h, { color: INK.grid, width: 1.5 }),
        text(MAP.x + MAP.w / 2, 14, `התחום, והחתך ${ltr(name)}`, { size: 14, color: INK.purple }),

        clipped([axes(cutPlane, 3), graph(1, INK.purple, 0.25), graph(1 / area, INK.green, 0), known2 ? line([cutPlane.X(mean), cutPlane.Y(0)], [cutPlane.X(mean), CUT.y], { color: INK.orange, width: 2, dashed: true }) + dot([cutPlane.X(mean), cutPlane.Y(0)], INK.orange, 6) : ""].join(""), CUT),
        rect(CUT.x, CUT.y, CUT.w, CUT.h, { color: INK.grid, width: 1.5 }),
        text(CUT.x + CUT.w, 198, `הפרוסה, השטח שלה ${shown("area") ? ltr(plain(area)) : "?"}`, { size: 13, color: INK.purple, anchor: "end" }),
        text(CUT.x + CUT.w, 213, `אחרי חלוקה בשטח: ${ltr(`f(${w} | ${v})`)}, שטח 1`, { size: 13, color: INK.green, anchor: "end" }),

        text(SIDE.x + SIDE.w, SIDE.y - 10, `השולית של ${G}: שטח הפרוסה בכל מקום`, { size: 14, color: INK.blue, anchor: "end" }),
        clipped([axes(side, 2), poly(areaPath, { color: INK.blue, width: 3 }), line([side.X(at), side.Y(0)], [side.X(at), side.Y(area)], { color: INK.purple, width: 2.5 }), dot([side.X(at), side.Y(area)], INK.purple, 6)].join(""), SIDE),
      ].join(""),
      handles: [{ id: "cut", label: `הערך של ${G} שבו חותכים`, x: v === "x" ? map.X(at) : MAP.x + MAP.w - 12, y: v === "x" ? MAP.y + MAP.h - 12 : map.Y(at), color: INK.purple }],
      facts: [
        { id: "area", label: `הצפיפות השולית של ${G} ב-${ltr(plain(at))}, השטח של הפרוסה`, value: exactly(area) },
        { id: "mean", label: `התוחלת המותנית ${ltr(`E(${O} | ${name})`)}`, value: Number.isFinite(mean) ? exactly(mean) : "לא קיימת, האינטגרל שלה מתבדר" },
      ],
      ...(k.note ? { hint: k.note } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["kind", "f", "outer", "a", "b", "low", "high"], "צפיפות שלי"),
    { kind: "tools", label: "מה ידוע", value: s.given, options: [["x", "X, מחפשים את Y"], ["y", "Y, מחפשים את X"]], set: (given) => ({ ...s, given }) },
    looks(s, FRONT),
    ...(s.kind === "normal"
      ? [{ kind: "slider" as const, label: "המתאם ρ", value: s.rho, text: String(s.rho), min: -0.95, max: 0.95, step: 0.05, set: (rho: number) => ({ ...s, rho: Number(rho.toFixed(2)) }) }]
      : [
        { kind: "text" as const, label: "הצפיפות f(x, y)", value: s.f, wide: true, set: (f: string) => ({ ...s, f }) },
        { kind: "choice" as const, label: "בין שני מספרים", value: s.outer, options: [["x", "x"], ["y", "y"]] as const, set: (outer: string) => (outer === s.outer ? s : { ...s, outer, low: swapped(s.low, outer), high: swapped(s.high, outer) }) },
        { kind: "text" as const, label: `${s.outer} מ-`, value: s.a, set: (a: string) => ({ ...s, a }) },
        { kind: "text" as const, label: `${s.outer} עד`, value: s.b, set: (b: string) => ({ ...s, b }) },
        { kind: "text" as const, label: `${innerOf(s.outer as V)} מ-`, value: s.low, set: (low: string) => ({ ...s, low }) },
        { kind: "text" as const, label: `${innerOf(s.outer as V)} עד`, value: s.high, set: (high: string) => ({ ...s, high }) },
      ]),
  ],
  drag(s, _, px, py) {
    const k = look(s);
    const map = mapPlane(k);
    const [lo, hi] = k.range[s.given as V];
    return { ...s, part: held((snap(s.given === "x" ? map.toX(px) : toY(map, py), map) - lo) / (hi - lo)) };
  },
  turn: turned,
  start: (s) => (s.part >= 0.979 ? { ...s, part: 0.02 } : s),
  step(s, dt) {
    const part = s.part + 0.12 * dt;
    return part >= 0.98 ? { state: { ...s, part: 0.98 }, done: true } : { state: { ...s, part }, done: false };
  },
};
const clampTo = ([lo, hi]: [number, number], v: number) => Math.min(hi, Math.max(lo, v));
/** The known one and the other one as x and y. */
const inOrder = (first: V, U: number, W: number): P => (first === "x" ? [U, W] : [W, U]);
const endsAt = (R: Region, U: number): [number, number] => [sideAt(R.low, R.outer, U), sideAt(R.high, R.outer, U)];
/** The same curve in the other letter, so that the field stays readable. */
const swapped = (side: string, outer: string) => (outer === "x" ? side.replace(/y/g, "x") : side.replace(/x/g, "y"));
