import { pickExample, type Example } from "./examples";
import { axes, clipped, planeOf, rounded, snap, toY, type Box } from "./plane";
import { dot, formula, INK, line, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** y'' + b y' + k y = F cos(ωt): a mass on a spring, beside the graph of its place. */
type State = { b: number; k: number; F: number; w: number; y0: number; v0: number; t: number };
// t is the part of the time that has passed, 0 to 1


const N = 2400;
const EXAMPLES: Example<State>[] = [
  { title: "בלי ריסון", state: { b: 0, k: 1, F: 0, w: 1, y0: 1.5, v0: 0 } },
  { title: "ריסון חלש", state: { b: 0.3, k: 1, F: 0, w: 1, y0: 1.5, v0: 0 } },
  { title: "ריסון קריטי", state: { b: 2, k: 1, F: 0, w: 1, y0: 1.5, v0: 0 } },
  { title: "ריסון חזק", state: { b: 4, k: 1, F: 0, w: 1, y0: 1.5, v0: 0 } },
  { title: "תהודה", state: { b: 0, k: 1, F: 0.3, w: 1, y0: 0, v0: 0 } },
  { title: "כמעט תהודה: פעימות", state: { b: 0, k: 1, F: 0.3, w: 1.25, y0: 0, v0: 0 } },
];
const GRAPH: Box = { x: 196, y: 40, w: 430, h: 322 };

/** How long a time is drawn: until a damped motion has almost stopped. */
export function timeOf({ b, k, F }: Pick<State, "b" | "k" | "F">): number {
  if (F || !b) return 24;
  const D = b * b - 4 * k;
  const slow = (b - Math.sqrt(Math.max(0, D))) / 2;
  return Math.min(24, Math.max(6, Math.ceil(5.5 / slow)));
}

const runs = new Map<string, number[]>();
/** y at N + 1 equal times, by Runge–Kutta. */
export function run(s: Pick<State, "b" | "k" | "F" | "w" | "y0" | "v0">): number[] {
  const key = [s.b, s.k, s.F, s.w, s.y0, s.v0].join("|");
  let ys = runs.get(key);
  if (ys) return ys;
  const h = timeOf(s) / N;
  const acc = (t: number, y: number, v: number) => s.F * Math.cos(s.w * t) - s.b * v - s.k * y;
  let [y, v] = [s.y0, s.v0];
  ys = [y];
  for (let i = 0; i < N; i++) {
    const t = i * h;
    const [k1, l1] = [v, acc(t, y, v)];
    const [k2, l2] = [v + (h / 2) * l1, acc(t + h / 2, y + (h / 2) * k1, v + (h / 2) * l1)];
    const [k3, l3] = [v + (h / 2) * l2, acc(t + h / 2, y + (h / 2) * k2, v + (h / 2) * l2)];
    const [k4, l4] = [v + h * l3, acc(t + h, y + h * k3, v + h * l3)];
    y += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    v += (h * (l1 + 2 * l2 + 2 * l3 + l4)) / 6;
    ys.push(y);
  }
  if (runs.size > 60) runs.clear();
  runs.set(key, ys);
  return ys;
}

const short = (v: number) => String(Number(v.toFixed(2)));
/** −t and not −1t */
const power = (v: number) => `e^(${Math.abs(v) === 1 ? (v < 0 ? "-" : "") : short(v)}t)`;
/** The roots of r² + br + k = 0 and what they say. */
export function rootsAt({ b, k }: Pick<State, "b" | "k">): { roots: string; kind: string; form: string } {
  const D = Number((b * b - 4 * k).toFixed(9));
  const [re, half] = [-b / 2, Math.sqrt(Math.abs(D)) / 2];
  if (D < 0) {
    const wave = `${half === 1 ? "" : short(half)}t`;
    const waves = `C₁cos(${wave}) + C₂sin(${wave})`;
    return { roots: `${b ? `${short(re)} ` : ""}± ${half === 1 ? "" : short(half)}i`, kind: b ? "ריסון חלש: מתנדנדת ודועכת" : "בלי ריסון: תנודה קבועה", form: b ? `${power(re)}·(${waves})` : waves };
  }
  if (D === 0) return { roots: `${short(re)}, כפול`, kind: "ריסון קריטי: חוזרת בלי להתנדנד", form: `(C₁ + C₂t)·${power(re)}` };
  return { roots: `${short(re - half)} , ${short(re + half)}`, kind: "ריסון חזק: חוזרת לאט", form: `C₁${power(re - half)} + C₂${power(re + half)}` };
}
const equation = (s: State) => {
  const part = (c: number, name: string) => (c === 0 ? "" : `+${c === 1 ? "" : short(c)}${name}`);
  return `y''${part(s.b, "y'")}${part(s.k, "y")}=${s.F ? `${s.F === 1 ? "" : short(s.F)}\\cos ${s.w === 1 ? "t" : `(${short(s.w)}t)`}` : "0"}`;
};
const reach = (s: State) => {
  const most = Math.max(...run(s).map(Math.abs), 1.9);
  return most * 1.12;
};

export const spring: Sim<State> = {
  id: "spring",
  title: "קפיץ: ריסון ותהודה",
  about: "השורשים של המשוואה האופיינית קובעים אם המסה מתנדנדת, דועכת או חוזרת ישר",
  play: "מריץ את הזמן",
  initial: { b: 0.3, k: 1, F: 0, w: 1, y0: 1.5, v0: 0, t: 1 },
  draw(s) {
    const ys = run(s);
    const top = reach(s);
    const long = timeOf(s);
    const p = planeOf(0, long, -top, top, GRAPH);
    const i = Math.min(N, Math.max(0, Math.round(s.t * N)));
    const now = ys[i];
    const where = p.Y(now);
    const line1 = ys.slice(0, i + 1).filter((_, k) => k % 4 === 0 || k === i).map((y, k): P => [p.X((Math.min(i, k * 4) * long) / N), p.Y(y)]);
    // y grows upwards, so the spring hangs from above
    const coils = Array.from({ length: 19 }, (_, k): P => [90 + (k === 0 || k === 18 ? 0 : k % 2 ? 16 : -16), 14 + ((where - 18 - 14) * k) / 18]);
    const info = rootsAt(s);
    const natural = Math.sqrt(s.k);
    const resonant = s.F !== 0 && s.b === 0 && Math.abs(s.w - natural) < 0.006;
    return {
      svg: [
        axes(p),
        rect(40, 8, 100, 6, { color: INK.soft, fill: INK.soft }),
        poly(coils, { color: INK.soft, width: 2.5 }),
        line([40, p.Y(0)], [GRAPH.x, p.Y(0)], { color: INK.soft, width: 1.5, dashed: true }),
        line([108, where], [p.X((i * long) / N), where], { color: INK.red, width: 1, dashed: true }),
        clipped(poly(line1, { color: INK.blue, width: 3 }), GRAPH),
        rect(68, where - 18, 44, 36, { color: INK.blue, fill: "#d0ebff", width: 2.5 }),
        dot([p.X((i * long) / N), where], INK.red),
        formula(210, 8, equation(s), INK.line, 18),
        text(618, p.Y(0) - 12, "t", { size: 16, color: INK.soft }),
      ].join(""),
      handles: [{ id: "y0", label: "המקום בהתחלה", x: p.X(0), y: p.Y(s.y0), color: INK.orange }],
      facts: [
        { id: "roots", label: "השורשים r", value: `\u2066${info.roots}\u2069` },
        { id: "kind", label: "המקרה", value: info.kind },
        { id: "form", label: s.F ? "הפתרון ההומוגני" : "צורת הפתרון", value: info.form },
        ...(s.F ? [{ id: "natural", label: "התדירות העצמית √k", value: rounded(natural) }] : []),
      ],
      ...(resonant ? { hint: "הכוח בתדירות העצמית של הקפיץ, ולכן המשרעת גדלה בלי סוף. זו תהודה." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["b", "k", "F", "w"], "ערכים שלי"),
    { kind: "slider", label: "הריסון b", value: s.b, text: short(s.b), min: 0, max: 5, step: 0.1, set: (b) => ({ ...s, b: Number(b.toFixed(2)), t: 1 }) },
    { kind: "slider", label: "קבוע הקפיץ k", value: s.k, text: short(s.k), min: 0.25, max: 6, step: 0.25, set: (k) => ({ ...s, k, t: 1 }) },
    { kind: "slider", label: "כוח חיצוני F", value: s.F, text: short(s.F), min: 0, max: 2, step: 0.1, set: (F) => ({ ...s, F: Number(F.toFixed(2)), t: 1 }) },
    ...(s.F ? [{ kind: "slider" as const, label: "תדירות הכוח ω", value: s.w, text: short(s.w), min: 0.25, max: 3, step: 0.05, set: (w: number) => ({ ...s, w: Number(w.toFixed(2)), t: 1 }) }] : []),
  ],
  drag(s, handle, _px, py) {
    if (handle !== "y0") return s;
    const p = planeOf(0, 1, -reach(s), reach(s), GRAPH);
    return { ...s, t: 1, y0: Math.min(2, Math.max(-2, snap(toY(p, py), { ...p, step: 1 }))) };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 12;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
