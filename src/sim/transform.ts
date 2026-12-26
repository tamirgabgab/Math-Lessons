import { constant, fromPoly, scaled, total } from "../analysis/poly";
import { substitute, toNotebook } from "../investigate/expr";
import { nice } from "../draw/nice";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, planeOf, toY, type Fn } from "./plane";
import { dot, formula, INK, line, ltr, text, type P } from "./svg";
import type { Control, Sim } from "./types";

/** A·f(Bx + C) + D: what each number does to the graph and to its important points. */
type State = { latex: string; A: number; B: number; C: number; D: number; t: number; x0: number; size: number };
interface Known { points: P[]; x?: number; y?: number }
const r = String.raw;
/** The important points and the asymptotes of the ready functions. */
const READY: Record<string, Known> = {
  "f(x)=x^2": { points: [[0, 0], [1, 1], [-1, 1]] },
  "f(x)=\\sqrt{x}": { points: [[0, 0], [1, 1], [4, 2]] },
  "f(x)=\\left|x\\right|": { points: [[0, 0], [1, 1], [-1, 1]] },
  "f(x)=e^x": { points: [[0, 1], [1, Math.E]], y: 0 },
  "f(x)=\\ln x": { points: [[1, 0], [Math.E, 1]], x: 0 },
  "f(x)=\\frac{1}{x}": { points: [[1, 1], [-1, -1]], x: 0, y: 0 },
  "f(x)=x^3": { points: [[0, 0], [1, 1], [-1, -1]] },
};
const EXAMPLES: Example<State>[] = [
  { title: "פרבולה", state: { latex: "f(x)=x^2", A: 1, B: 1, C: -2, D: -1, x0: 1, size: 5 } },
  { title: "שורש", state: { latex: r`f(x)=\sqrt{x}`, A: -1, B: 1, C: 3, D: 2, x0: 1, size: 5 } },
  { title: "ערך מוחלט", state: { latex: r`f(x)=\left|x\right|`, A: -2, B: 1, C: -1, D: 3, x0: 1, size: 5 } },
  { title: "סינוס", state: { latex: r`f(x)=\sin x`, A: 2, B: 2, C: 0, D: 1, x0: 1.57, size: 4 } },
  { title: "מעריכית", state: { latex: "f(x)=e^x", A: 1, B: -1, C: 0, D: -2, x0: 1, size: 5 } },
  { title: "לוגריתם", state: { latex: r`f(x)=\ln x`, A: 1, B: 1, C: 2, D: 1, x0: 1, size: 5 } },
  { title: "1/x", state: { latex: r`f(x)=\frac{1}{x}`, A: 2, B: 1, C: -2, D: 1, x0: 1, size: 5 } },
  { title: "חזקה שלישית", state: { latex: "f(x)=x^3", A: -0.5, B: 1, C: 1, D: 1, x0: 1, size: 5 } },
];
const num = (v: number) => nice(v, 2).text;
const coordinate = (v: number) => (Math.abs(v - Math.E) < 1e-9 ? "e" : exactly(v, 2));
const pair = ([x, y]: P) => ltr(`(${coordinate(x)}, ${coordinate(y)})`);

/** The zeros and the turning points of a function that was typed, up to five of them. */
export function pointsOf(latex: string): Known {
  if (READY[latex]) return READY[latex];
  const { f, df } = compile(latex);
  const out: P[] = [];
  const root = (h: Fn, a: number, b: number) => { let [lo, hi] = [a, b]; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (h(m) * h(lo) > 0) lo = m; else hi = m; } return (lo + hi) / 2; };
  const add = (x: number) => { const y = f(x); if (Number.isFinite(y) && !out.some((p) => Math.abs(p[0] - x) < 0.02)) out.push([Math.abs(x) < 1e-9 ? 0 : x, Math.abs(y) < 1e-9 ? 0 : y]); };
  const N = 400;
  for (const h of [df, f]) for (let i = 0; i < N; i++) {
    const [a, b] = [-7.013 + (14 * i) / N, -7.013 + (14 * (i + 1)) / N];
    const [p, q] = [h(a), h(b)];
    if (!Number.isFinite(p + q) || p * q > 0) continue;
    const x = root(h, a, b);
    // a change of sign across a pole isn't a zero
    if (Math.abs(h(x)) < 1e-6 * (1 + Math.abs(p) + Math.abs(q))) add(x);
  }
  if (!out.length) for (const x of [0, 1]) add(x);
  return { points: out.sort((a, b) => Math.abs(a[0]) - Math.abs(b[0])).slice(0, 5).sort((a, b) => a[0] - b[0]) };
}
/** What is left of each number at the part t of the way: first C, then B, then A, then D. */
export function stage(s: State, t = s.t) {
  const part = (i: number) => Math.max(0, Math.min(1, t - i));
  const mix = (to: number, i: number, from = 1) => from + (to - from) * part(i);
  let k = mix(1 / s.B, 1);
  if (Math.abs(k) < 0.02) k = 0.02;
  const [C, A, D] = [mix(s.C, 0, 0), mix(s.A, 2), mix(s.D, 3, 0)];
  return { A, k, C, D, move: ([x, y]: P): P => [(x - C) * k, A * y + D], of: (f: Fn): Fn => (x) => A * f(x / k + C) + D };
}
/** f(2x − 3) */
const inside = (B: number, C: number) => `${B === 1 ? "" : B === -1 ? "-" : num(B).includes("/") ? `(${num(B)})` : num(B)}x${C ? ` ${C < 0 ? "-" : "+"} ${num(Math.abs(C))}` : ""}`;
/** The four steps, in the order in which they are done. */
export function movesOf({ A, B, C, D }: Pick<State, "A" | "B" | "C" | "D">): string[] {
  const size = (v: number, wide: string, narrow: string) => (Math.abs(v) > 1 ? `${wide} פי ${ltr(num(Math.abs(v)))}` : `${narrow} פי ${ltr(num(1 / Math.abs(v)))}`);
  return [
    C ? `הזזה ${C > 0 ? "שמאלה" : "ימינה"} ב-${ltr(num(Math.abs(C)))}` : "אין הזזה לצדדים",
    B === 1 ? "אין כיווץ לרוחב" : [Math.abs(B) !== 1 ? size(B, "כיווץ לרוחב", "מתיחה לרוחב") : "", B < 0 ? "שיקוף בציר y" : ""].filter(Boolean).join(" ו"),
    A === 1 ? "אין מתיחה לגובה" : [Math.abs(A) !== 1 ? size(A, "מתיחה לגובה", "כיווץ לגובה") : "", A < 0 ? "שיקוף בציר x" : ""].filter(Boolean).join(" ו"),
    D ? `הזזה ${D > 0 ? "למעלה" : "למטה"} ב-${ltr(num(Math.abs(D)))}` : "אין הזזה לגובה",
  ];
}
const latexOf = (v: number) => nice(v, 2).latex;
/** g(x) = 2f(x − 3) + 1, and the same with the function itself. */
function written(s: State): string {
  const front = s.A === 1 ? "" : s.A === -1 ? "-" : latexOf(s.A);
  const arg = `${s.B === 1 ? "" : s.B === -1 ? "-" : latexOf(s.B)}x${s.C ? `${s.C < 0 ? "-" : "+"}${latexOf(Math.abs(s.C))}` : ""}`;
  const end = s.D ? `${s.D < 0 ? "-" : "+"}${latexOf(Math.abs(s.D))}` : "";
  return `g(x)=${front}${front.endsWith("}") ? "\\," : ""}f\\left(${arg}\\right)${end}`;
}
const planeFor = (size: number) => { const w = 592 / 346; return planeOf(-size * w, size * w, -size, size); };
const FIELDS = [["C", -6, 6], ["B", -4, 4], ["A", -4, 4], ["D", -6, 6]] as const;
const TITLES = { A: "A: לגובה", B: "B: לרוחב", C: "C: לצדדים", D: "D: למעלה ולמטה" };

export const transformSim: Sim<State> = {
  id: "transform",
  title: "הזזות ומתיחות של גרף",
  about: "מחוונים ל-A, B, C, D בפונקציה A·f(Bx+C)+D: מה כל מספר עושה לגרף ולנקודות החשובות שלו",
  play: "בונה את הגרף החדש בארבעה שלבים: הזזה לצדדים, רוחב, גובה, הזזה למעלה",
  initial: { latex: "f(x)=x^2", A: 1, B: 1, C: -2, D: -1, t: 4, x0: 1, size: 5 },
  draw(s) {
    const c = compile(s.latex);
    const p = planeFor(s.size);
    const to = ([x, y]: P): P => [p.X(x), p.Y(y)];
    const now = stage(s);
    const g = now.of(c.f);
    const known = pointsOf(s.latex);
    const full = stage(s, 4);
    const moves = movesOf(s);
    const done = s.t >= 4;
    const y0 = c.f(s.x0);
    const own: P = [s.x0, y0];
    const moved = now.move(own);
    const image = full.move(known.points[0] ?? own);
    const shows = ([x, y]: P) => x > p.left && x < p.right && y > p.bottom && y < p.top;
    const asymptote = (x: number | undefined, y: number | undefined, m: ReturnType<typeof stage> | null, color: string) => [
      x === undefined ? "" : line([p.X(m ? m.move([x, 0])[0] : x), 0], [p.X(m ? m.move([x, 0])[0] : x), 380], { color, width: 1.6, dashed: true }),
      y === undefined ? "" : line([0, p.Y(m ? m.move([0, y])[1] : y)], [640, p.Y(m ? m.move([0, y])[1] : y)], { color, width: 1.6, dashed: true }),
    ].join("");
    let whole = "";
    try { whole = toNotebook(total([scaled(s.A, substitute(c.expr, c.v, fromPoly([s.C, s.B], "x"))), constant(s.D)])); } catch { /* only the short form is written */ }
    return {
      svg: [
        axes(p),
        clipped([
          asymptote(known.x, known.y, now, INK.orange),
          curve(c.f, p, INK.soft).replace('stroke-width="3"', 'stroke-width="2.2" stroke-dasharray="7 6"'),
          curve(g, p, INK.blue),
          ...known.points.map((q) => dot(to(q), INK.soft, 4)),
          ...known.points.map((q) => now.move(q)).filter(shows).map((q) => dot(to(q), INK.blue, 5)),
          Number.isFinite(y0) ? line(to(own), to(moved), { color: INK.red, width: 1.8, dashed: true }) + dot(to(moved), INK.red, 6) : "",
        ].join("")),
        formula(32, 18, `${c.latex.replace(/^\w+\([a-z]\)/, "f(x)")}`, INK.soft, 17),
        formula(32, 50, written(s) + (whole && whole.length < 60 ? `=${whole}` : ""), INK.blue, 18),
        done ? "" : text(608, 26, `שלב ${Math.min(4, Math.floor(s.t) + 1)}: ${moves[Math.min(3, Math.floor(s.t))]}`, { size: 17, color: INK.red, anchor: "end", bold: true }),
      ].join(""),
      handles: [
        ...(Number.isFinite(y0) && shows(own) ? [{ id: "x0", label: "נקודה על הגרף של f", x: p.X(s.x0), y: p.Y(y0), color: INK.soft }] : []),
        ...(done && shows(image) ? [{ id: "g", label: "הגרף החדש: גרירה משנה את C ואת D", x: p.X(image[0]), y: p.Y(image[1]), color: INK.blue }] : []),
      ],
      facts: [
        ...moves.map((value, i) => ({ id: `m${i}`, label: `${i + 1}. ${ltr([`f(${inside(1, s.C)})`, `f(${inside(s.B, s.C)})`, "A·f", "A·f + D"][i])}`, value })),
        { id: "points", label: "הנקודות החשובות", value: known.points.slice(0, 3).map((q) => `${pair(q)} ${ltr("→")} ${pair(full.move(q))}`).join(" ;  ") },
        ...(known.x !== undefined ? [{ id: "vx", label: "האסימפטוטה האנכית", value: `x = ${exactly(full.move([known.x, 0])[0], 2)}` }] : []),
        ...(known.y !== undefined ? [{ id: "hy", label: "האסימפטוטה האופקית", value: `y = ${exactly(full.move([0, known.y])[1], 2)}` }] : []),
      ],
      hint: "גוררים את הנקודה האפורה על f, ורואים לאן היא עוברת. גרירה של הנקודה הכחולה מזיזה את הגרף החדש",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES.map((e) => ({ ...e, state: { ...e.state, t: 4 } })), ["latex"]),
    ...FIELDS.map(([key, min, max]): Control<State> => ({ kind: "slider", label: TITLES[key], value: s[key], text: num(s[key]), min, max, step: 0.25, set: (v) => ({ ...s, t: 4, [key]: v === 0 && (key === "A" || key === "B") ? 0.25 : v }) })),
    { kind: "slider", label: "גודל הצירים", value: s.size, text: "", min: 3, max: 12, step: 1, set: (size) => ({ ...s, size }) },
    { kind: "button", label: "חזרה ל-f", apply: () => ({ ...s, A: 1, B: 1, C: 0, D: 0, t: 4 }) },
  ],
  drag(s, id, sx, sy) {
    const p = planeFor(s.size);
    const [x, y] = [Math.max(p.left, Math.min(p.right, p.toX(sx))), toY(p, sy)];
    if (id === "x0") return { ...s, x0: Number((Math.round(x * 20) / 20).toFixed(2)) };
    const [a, b] = pointsOf(s.latex).points[0] ?? [s.x0, compile(s.latex).f(s.x0)];
    const near = (v: number) => Math.max(-6, Math.min(6, Math.round(v * 4) / 4)) + 0;
    return { ...s, t: 4, C: near(a - s.B * x), D: near(y - s.A * b) };
  },
  start: (s) => (s.t >= 4 ? { ...s, t: 0 } : s),
  step: (s, dt) => (s.t + dt / 1.6 >= 4 ? { state: { ...s, t: 4 }, done: true } : { state: { ...s, t: s.t + dt / 1.6 }, done: false }),
};
