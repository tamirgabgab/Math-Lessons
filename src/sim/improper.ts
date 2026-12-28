import { growth, size } from "../analysis/asymptotic";
import { analyseIntegral } from "../analysis/improper";
import { unbounded } from "../analysis/riemann";
import { bound, nice } from "../draw/nice";
import { toNotebook } from "../investigate/expr";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, plane, planeOf, rounded, type Box, type Fn } from "./plane";
import { dot, formula, INK, line, ltr, path, poly, text, type P } from "./svg";
import type { Fact, Sim } from "./types";

/**
 * An improper integral: b goes to infinity, or to the point where the function isn't bounded, and the area is written below as a function of b.
 * `zoom` goes on where b can't be seen any more: ten times further, or ten times closer to the point.
 */
type State = { latex: string; from: string; to: string; b: number; zoom: number };

const TOP: Box = { x: 24, y: 10, w: 592, h: 168 };
const LOW: Box = { x: 24, y: 200, w: 592, h: 168 };
const FIRST = 10;
const MOST = 2;
/** The parts of the way from the fixed end where b may be, in the window. */
const FAR = 0.97;
const NEAR = 0.02;

const EXAMPLES: Example<State>[] = [
  { title: "1/x² עד אינסוף", state: { latex: "f(x)=\\frac{1}{x^2}", from: "1", to: "∞", b: 3, zoom: 0 } },
  { title: "1/x עד אינסוף", state: { latex: "f(x)=\\frac{1}{x}", from: "1", to: "∞", b: 3, zoom: 0 } },
  { title: "e⁻ˣ עד אינסוף", state: { latex: "f(x)=e^{-x}", from: "0", to: "∞", b: 1, zoom: 0 } },
  { title: "1/(1+x²) ממינוס אינסוף", state: { latex: "f(x)=\\frac{1}{1+x^2}", from: "-∞", to: "0", b: -2, zoom: 0 } },
  { title: "1/√x ליד 0", state: { latex: "f(x)=\\frac{1}{\\sqrt{x}}", from: "0", to: "1", b: 0.5, zoom: 0 } },
  { title: "1/x ליד 0", state: { latex: "f(x)=\\frac{1}{x}", from: "0", to: "1", b: 0.5, zoom: 0 } },
  { title: "ln x ליד 0, שטח שלילי", state: { latex: "f(x)=\\ln x", from: "0", to: "1", b: 0.5, zoom: 0 } },
  { title: "1/x² ליד 0", state: { latex: "f(x)=\\frac{1}{x^2}", from: "0", to: "1", b: 0.5, zoom: 0 } },
];

interface Ends {
  /** The end that stays. */
  a: number;
  /** Where b goes, a number or ±∞. */
  p: number;
  dir: 1 | -1;
}
const known = new Map<string, Ends & { result: string; value: number | null }>();
/** Which end is the improper one, and what the integral is. Throws a message in Hebrew when it isn't one integral with one such end. */
export function endsOf({ latex, from, to }: Pick<State, "latex" | "from" | "to">) {
  const key = [latex, from, to].join("|");
  let out = known.get(key);
  if (out) return out;
  const [lo, hi] = [bound(from, "מ-"), bound(to, "עד")];
  if (!(lo < hi)) throw new Error("הקצה הראשון צריך להיות קטן מהשני");
  const { expr, v, f } = compile(latex);
  const open = (at: number, side: 1 | -1) => {
    if (!Number.isFinite(at)) return true;
    const g = growth(expr, v, { at, side });
    return g ? size(g) === 1 : !(Math.abs(f(at + side * 1e-9)) < 1e4);
  };
  const [left, right] = [open(lo, 1), open(hi, -1)];
  // everything that the farthest picture shows
  const far = FIRST * 10 ** MOST;
  const [a, b] = [Number.isFinite(lo) ? lo + (left ? 1e-4 : 0) : Math.min(hi, 0) - far, Number.isFinite(hi) ? hi - (right ? 1e-4 : 0) : Math.max(lo, 0) + far];
  if (unbounded(expr, v, a, b)) throw new Error("יש נקודה שבה הפונקציה לא חסומה בתוך הקטע. מפצלים בה את האינטגרל, וכאן בוחרים חלק אחד");
  if (left && right) throw new Error("שני הקצוות לא אמיתיים. מפצלים את האינטגרל, וכאן בוחרים חלק אחד");
  if (!left && !right) throw new Error("זה אינטגרל רגיל: הקטע סופי והפונקציה חסומה בו");
  const { verdict, value } = analyseIntegral(expr, v, lo, hi);
  const result = verdict === "diverges" ? "מתבדר" : verdict === "unknown" ? "לא הוכרע" : value === null ? "מתכנס" : `מתכנס ל-${ltr(exactly(value))}`;
  known.set(key, (out = { a: left ? hi : lo, p: left ? lo : hi, dir: left ? -1 : 1, result, value: verdict === "diverges" || verdict === "unknown" ? null : value }));
  return out;
}

/** What is seen: `reach` is from the fixed end to the edge, or from the point to the edge. */
function windowOf({ a, p, dir }: Ends, zoom: number): { left: number; right: number; reach: number } {
  const infinite = !Number.isFinite(p);
  const reach = infinite ? FIRST * 10 ** zoom : Math.abs(a - p) / 10 ** zoom;
  const [near, far] = infinite ? [a - dir * 0.06 * reach, a + dir * reach] : [p + dir * 0.06 * reach, p - dir * 1.06 * reach];
  return { left: Math.min(near, far), right: Math.max(near, far), reach };
}
/** b inside the window: never on the point itself. */
function held(e: Ends, zoom: number, b: number): number {
  const { reach } = windowOf(e, zoom);
  const infinite = !Number.isFinite(e.p);
  const far = infinite ? (b - e.a) * e.dir : (e.p - b) * e.dir;
  const inside = Math.min(infinite ? FAR * reach : reach, Math.max(infinite ? 0 : (NEAR / 4) * reach, far));
  const d = Number(inside.toPrecision(3));
  const x = Number((infinite ? e.a + e.dir * d : e.p - e.dir * d).toPrecision(10));
  // the rounding doesn't take it past the fixed end
  return (x - e.a) * e.dir < 0 ? e.a : x;
}

let kept: { key: string; F: Fn } | null = null;
/** The area between the fixed end and x, with its sign. NaN from the place where the function turns too fast to be followed. */
export function areaTo(s: Pick<State, "latex" | "from" | "to" | "zoom">): Fn {
  const key = [s.latex, s.from, s.to, s.zoom].join("|");
  if (kept?.key === key) return kept.F;
  const e = endsOf(s);
  const { a, p, dir } = e;
  const { f } = compile(s.latex);
  const at = (x: number) => { const y = f(x); return Number.isFinite(y) ? y : f(x + 1e-9) || 0; };
  const cell = (x: number, y: number) => {
    const m = (x + y) / 2, h = (y - x) / 2, g = h * Math.sqrt(0.6);
    return (Math.abs(h) * (5 * at(m - g) + 8 * at(m) + 5 * at(m + g))) / 9;
  };
  const N = 1500;
  const { reach } = windowOf(e, s.zoom);
  const whole = Math.abs(a - p);
  // the steps are small where the function is steep: near the point, or near the beginning of a long way
  const node = (i: number) => (Number.isFinite(p) ? p - dir * whole * ((NEAR / 8) * (reach / whole)) ** (i / N) : a + dir * reach * (i / N) ** 2);
  const [nodes, total] = [[node(0)], [0]];
  /** Halves the step until the halves say the same as the whole. false: there is no use to go on. */
  const add = (x: number, y: number, more: number): boolean => {
    const m = (x + y) / 2, two = cell(x, m) + cell(m, y), sum = total[total.length - 1] + two;
    const off = Math.abs(two - cell(x, y)), scale = Math.abs(two) + Math.abs(sum);
    if (off < 1e-7 * scale + 1e-12 || (!more && off < 1e-5 * (1 + scale))) { nodes.push(y); total.push(sum); return true; }
    return more > 0 && nodes.length < 40000 && add(x, m, more - 1) && add(m, y, more - 1);
  };
  for (let i = 1; i <= N && add(node(i - 1), node(i), 20); i++);
  const end = nodes.length - 1;
  const F = (x: number) => {
    if ((x - a) * dir < -1e-9 || (nodes[end] - x) * dir < -1e-9) return NaN;
    let [lo, hi] = [0, end];
    while (lo < hi) { const m = Math.ceil((lo + hi) / 2); if ((x - nodes[m]) * dir >= 0) lo = m; else hi = m - 1; }
    return total[lo] + (Math.abs(x - nodes[lo]) < 1e-14 ? 0 : cell(nodes[lo], x));
  };
  kept = { key, F };
  return F;
}

const zoomNames = (infinite: boolean) => (infinite ? [["0", "קרוב"], ["1", "פי 10"], ["2", "פי 100"]] : [["0", "כל הקטע"], ["1", "קרוב פי 10"], ["2", "קרוב פי 100"]]) as [string, string][];

/** The state for a function that was typed. */
export function ownImproper(latex: string, from: string, to: string): State {
  const e = endsOf({ latex, from, to });
  return { latex, from, to, zoom: 0, b: held(e, 0, Number.isFinite(e.p) ? (e.a + e.p) / 2 : e.a + e.dir * 2) };
}

export const improper: Sim<State> = {
  id: "improper",
  title: "אינטגרל לא אמיתי",
  about: "גוררים את b לאינסוף, או לנקודה שבה הפונקציה לא חסומה, ורואים אם השטח מתייצב או ממשיך לגדול",
  play: "מזיז את b, ובכל פעם שהוא מגיע לקצה התמונה מתרחקת או מתקרבת פי 10",
  initial: { latex: "f(x)=\\frac{1}{x^2}", from: "1", to: "∞", b: 3, zoom: 0 },
  draw(s, shown) {
    const e = endsOf(s);
    const { a, p, dir, result, value } = e;
    const infinite = !Number.isFinite(p);
    const c = compile(s.latex);
    const F = areaTo(s);
    const b = held(e, s.zoom, s.b);
    const { left, right, reach } = windowOf(e, s.zoom);
    // the height stays while the picture goes far, and follows the function when it comes near the point
    const first = windowOf(e, 0);
    const shape = plane(infinite ? c.f : (x) => ((p - x) * dir > 0.05 * reach ? c.f(x) : NaN), infinite ? first.left : left, infinite ? first.right : right, TOP);
    const top = planeOf(left, right, shape.bottom, shape.top, TOP);
    const near = infinite ? a : p - dir * Math.min(1.06 * reach, Math.abs(a - p));
    const seen = Array.from({ length: 241 }, (_, i) => near + ((b - near) * i) / 240);
    const heights = Array.from({ length: 101 }, (_, i) => F(infinite ? a + dir * reach * (i / 100) : p - dir * reach * Math.max(NEAR / 4, i / 100))).filter(Number.isFinite);
    const limit = shown("result") ? value : null;
    const [low, high] = [Math.min(0, ...heights, limit ?? 0), Math.max(0, ...heights, limit ?? 0)];
    const pad = (high - low || 1) * 0.12;
    const below = planeOf(left, right, low - pad, high + pad, LOW);
    const area = F(b);
    const shade = (sign: 1 | -1, color: string) => poly([[top.X(near), top.Y(0)], ...seen.map((x): P => { const y = c.f(x); return [top.X(x), top.Y(sign > 0 ? Math.max(0, y || 0) : Math.min(0, y || 0))]; }), [top.X(b), top.Y(0)]], { color: "none", fill: color, opacity: 0.28 }, true);
    const say = (x: number) => (Number.isFinite(x) ? nice(x).latex : `${x < 0 ? "-" : ""}\\infty`);
    const limits = dir > 0 ? `\\int_{${say(a)}}^{b}` : `\\int_{b}^{${say(a)}}`;
    const facts: Fact[] = [{ id: "result", label: "האינטגרל", value: result }];
    return {
      svg: [
        axes(top), axes(below),
        clipped([
          shade(1, INK.blue), shade(-1, INK.red),
          infinite ? "" : line([top.X(p), TOP.y], [top.X(p), TOP.y + TOP.h], { color: INK.purple, width: 1.8, dashed: true }),
          curve(c.f, top, INK.line),
          line([top.X(b), top.Y(0)], [top.X(b), top.Y(c.f(b))], { color: INK.orange, width: 3 }),
        ].join(""), TOP),
        clipped([
          infinite ? "" : line([below.X(p), LOW.y], [below.X(p), LOW.y + LOW.h], { color: INK.purple, width: 1.8, dashed: true }),
          limit === null ? "" : line([LOW.x, below.Y(limit)], [LOW.x + LOW.w, below.Y(limit)], { color: INK.purple, width: 2, dashed: true }),
          path(seen.filter((x) => Number.isFinite(F(x))).map((x, i) => `${i ? "L" : "M"}${below.X(x).toFixed(1)} ${below.Y(F(x)).toFixed(1)}`).join(""), { color: INK.green, width: 3.5 }),
          Number.isFinite(area) ? dot([below.X(b), below.Y(area)], INK.green) : "",
        ].join(""), LOW),
        // where the function is low
        formula(infinite === dir > 0 ? 330 : 40, TOP.y + (shape.top > -shape.bottom ? 4 : 118), `\\lim_{b\\to ${say(p)}${infinite ? "" : dir > 0 ? "^-" : "^+"}}${limits}${toNotebook(c.expr)}\\,d${c.v}`, INK.line, 16),
        text((dir > 0 ? 610 : 34) - (infinite ? 0 : dir * 45), LOW.y + (high > 0 ? 142 : 58), `השטח עד b = ${ltr(String(Number(b.toPrecision(4))))} ${Number.isFinite(area) ? `הוא ${ltr(rounded(area))}` : "לא חושב"}`, { size: 16, bold: true, color: INK.green, anchor: dir > 0 ? "end" : "start" }),
        text(top.X(b), TOP.y + TOP.h + 10, "b", { size: 17, bold: true, color: INK.orange }),
      ].join(""),
      handles: [{ id: "b", label: "הגבול b", x: top.X(b), y: top.Y(0), color: INK.orange }],
      facts,
      ...(Number.isFinite(area) ? {} : { note: "הפונקציה מתנדנדת כאן מהר מדי, ולכן השטח מחושב רק עד המקום שבו הקו הירוק נעצר." }),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex", "from", "to"]),
    { kind: "tools", label: "כמה רואים", value: String(s.zoom), options: zoomNames(!Number.isFinite(endsOf(s).p)), set: (zoom) => ({ ...s, zoom: Number(zoom), b: held(endsOf(s), Number(zoom), s.b) }) },
  ],
  drag(s, _, px) {
    const e = endsOf(s);
    const { left, right } = windowOf(e, s.zoom);
    return { ...s, b: held(e, s.zoom, planeOf(left, right, 0, 1, TOP).toX(px)) };
  },
  start(s) {
    const e = endsOf(s);
    const done = Math.abs(s.b - ended(e)) < 1e-9 * (1 + Math.abs(s.b));
    return done ? { ...s, zoom: 0, b: Number.isFinite(e.p) ? e.a : held(e, 0, e.a) } : s;
  },
  step(s, dt) {
    const e = endsOf(s);
    const { reach } = windowOf(e, s.zoom);
    const last = ended(e);
    const edge = Number.isFinite(e.p) ? (s.zoom < MOST ? e.p - e.dir * 0.1 * reach : last) : s.zoom < MOST ? e.a + e.dir * FAR * reach : last;
    const b = s.b + e.dir * 0.28 * reach * dt;
    if ((edge - b) * e.dir > 0) return { state: { ...s, b }, done: false };
    return s.zoom < MOST ? { state: { ...s, b: edge, zoom: s.zoom + 1 }, done: false } : { state: { ...s, b: last }, done: true };
  },
};
/** Where the play button stops. */
function ended(e: Ends): number {
  const { reach } = windowOf(e, MOST);
  return Number.isFinite(e.p) ? e.p - e.dir * NEAR * reach : e.a + e.dir * FAR * reach;
}
