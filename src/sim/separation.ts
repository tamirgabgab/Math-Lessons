import { nice } from "../draw/nice";
import * as N from "../fourier/num";
import { rowsOf } from "../fourier/read";
import { evaluate } from "../investigate/expr";
import { ENDS, endsOf, inTime, modes, readSeparation, solutionOf, type Ends, type Kind, type Known as Modes, type Separation } from "../separation/separate";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, planeOf, type Fn, type Plane } from "./plane";
import { dot, INK, line, ltr, rect, text } from "./svg";
import type { Control, Sim, SimView } from "./types";

/** A rod that cools down and a string that moves, by the series of `separation/`. The rows are written as in `rowsOf`. */
type Heat = { rows: string; ends: string; rate: string; t: number; x: number; n: number; first: boolean };
type Wave = Heat & { g: string; running: boolean };
const MOST = 60;
const num = (v: number) => nice(Math.abs(v) < 5e-4 ? 0 : v, 3).text;
const BOXES = { heat: { x: 24, y: 14, w: 592, h: 276 }, wave: { x: 24, y: 14, w: 592, h: 346 } };

interface Known { p: Separation; L: number; /** The time that is shown: until almost nothing changes, or one period. */ time: number; f: Fn; plane: Plane; m: Modes; /** The beginning, drawn once. */ start: string }
const thin = (svg: string) => svg.replace('stroke-width="3"', 'stroke-width="1.8"');
const cache = new Map<string, Known>();
function known(kind: Kind, s: Heat, g = ""): Known {
  const key = JSON.stringify([kind, s.rows, s.ends, s.rate, g]);
  let k = cache.get(key);
  if (!k) {
    const p = readSeparation({ kind, ends: (ENDS as readonly string[]).includes(s.ends) ? (s.ends as Ends) : "zero", rows: rowsOf(s.rows), g, rate: s.rate });
    const L = N.value(p.L);
    const m = modes(p, MOST);
    const { list } = m;
    // the slowest mode that is there
    const slow = list.find((x) => Math.abs(x.a) > 1e-9 || Math.abs(x.b) > 1e-9) ?? list[0];
    const time = kind === "heat" ? 3.5 / slow.w : (2 * Math.PI) / list[0].w;
    const f: Fn = (x) => evaluate((p.f.find((q) => x <= N.value(q.to)) ?? p.f[p.f.length - 1]).f, { x });
    const u = solutionOf(p, m);
    const ys = Array.from({ length: 81 }, (_, i) => (i / 80) * L).flatMap((x) => [f(x), ...(kind === "wave" ? Array.from({ length: 25 }, (_, j) => u(x, (j / 24) * time)) : [])]);
    let [low, high] = [Math.min(0, ...ys), Math.max(0, ...ys)];
    if (high - low < 1e-9) [low, high] = [-1, 1];
    const pad = (high - low) * 0.12;
    const plane = planeOf(-0.04 * L, 1.04 * L, low - pad, high + pad, BOXES[kind]);
    k = { p, L, time, f, plane, m, start: thin(curve(f, plane, kind === "heat" ? INK.soft : INK.grid, 0, L)) };
    if (cache.size > 12) cache.clear();
    cache.set(key, k);
  }
  return k;
}
/** The first n modes. */
const firstOf = ({ m }: Known, n: number): Modes => ({ ...m, list: m.list.slice(0, Math.round(n)) });
const failed = (e: unknown): SimView => ({ svg: text(320, 190, "אין מה להציג", { size: 18 }), handles: [], facts: [], note: (e as Error).message });
/** The time is kept as a part of the whole, so that it fits every example. */
const timeOf = (k: Known, s: Heat) => Math.min(1, Math.max(0, s.t)) * k.time;
const at = (k: Known, s: Heat) => Math.min(k.L, Math.max(0, s.x * k.L));

/** Blue for cold, red for hot. */
function heatColor(v: number): string {
  const c = Math.min(1, Math.max(0, v));
  const mix = (a: number, b: number) => Math.round(a + (b - a) * c);
  return `rgb(${mix(208, 224)},${mix(235, 49)},${mix(255, 49)})`;
}
export const HEAT_EXAMPLES: Example<Heat>[] = [
  { title: "מוט חם שקצותיו קרים", state: { rows: "1~0~π", ends: "zero", rate: "1", t: 0, x: 0.5 } },
  { title: "מוט מבודד", state: { rows: "x~0~2", ends: "free", rate: "1", t: 0, x: 0.75 } },
  { title: "קצה אחד מבודד", state: { rows: "x~0~π", ends: "zero-free", rate: "1", t: 0, x: 1 } },
  { title: "חצי מוט חם, מבודד", state: { rows: "1~0~1;0~1~2", ends: "free", rate: "1", t: 0, x: 0.25 } },
  { title: "שני סינוסים", state: { rows: "\\sin(x)+\\sin(5x)~0~π", ends: "zero", rate: "1", t: 0, x: 0.5 } },
];
export const WAVE_EXAMPLES: Example<Wave>[] = [
  { title: "מיתר פרוט", state: { rows: "x~0~1;2-x~1~2", g: "0", ends: "zero", rate: "1", t: 0, x: 0.5 } },
  { title: "פריטה קרוב לקצה", state: { rows: "4x~0~1/2;(4/3)(2-x)~1/2~2", g: "0", ends: "zero", rate: "1", t: 0, x: 0.25 } },
  { title: "גל עומד אחד", state: { rows: "\\sin(3x)~0~π", g: "0", ends: "zero", rate: "1", t: 0, x: 0.5 } },
  { title: "קצה חופשי", state: { rows: "x~0~2", g: "0", ends: "zero-free", rate: "1", t: 0, x: 1 } },
  { title: "מכה על המיתר", state: { rows: "0~0~1", g: "1", ends: "zero", rate: "1", t: 0, x: 0.5 } },
];
const KEYS = ["rows", "ends", "rate"] as const;

export const heatSim: Sim<Heat> = {
  id: "heat",
  title: "מוט שמתקרר",
  about: "משוואת החום על מוט: איך הטמפרטורה מתיישרת עם הזמן, ואיך האיברים המהירים בטור נעלמים קודם",
  play: "מעבירה את הזמן",
  initial: { rows: "1~0~π", ends: "zero", rate: "1", t: 0, x: 0.5, n: MOST, first: false },
  draw(s) {
    let k: Known;
    try { k = known("heat", s); } catch (e) { return failed(e); }
    const { plane: p, L } = k;
    const t = timeOf(k, s);
    const series = solutionOf(k.p, firstOf(k, s.n));
    // a sum of waves never jumps, and the beginning may
    const smooth = t > 0 || s.n < MOST;
    const u: Fn = (x) => (smooth ? series(x, t) : k.f(x));
    const { fn, start, list } = k.m;
    const lone = list.find((m) => Math.abs(m.a) > 1e-9);
    const x = at(k, s);
    const [low, high] = [p.bottom, p.top].map((v) => v * 0.9);
    const M = 80;
    const cells = Array.from({ length: M }, (_, i) => rect(p.X((i / M) * L), 312, p.X(L / M) - p.X(0) + 0.6, 28, { color: "none", width: 0, fill: heatColor((u(((i + 0.5) / M) * L) - low) / (high - low)) })).join("");
    const ends = endsOf(k.p.ends).map((e) => e === "free");
    const caps = ends.map((free, i) => line([p.X(i * L), 306], [p.X(i * L), 346], { color: free ? INK.orange : INK.blue, width: 5 }));
    return {
      svg: [
        axes(p),
        clipped([
          k.start,
          s.first && lone ? curve((z) => start + inTime("heat", lone, t) * Math[fn](lone.mu * z), p, INK.green, 0, L, true) : "",
          curve(u, p, INK.red, 0, L, smooth),
        ].join(""), p.box),
        cells, rect(p.X(0), 312, p.X(L) - p.X(0), 28, { color: INK.line, width: 1.5 }), ...caps,
        text(320, 360, ends.map((free, i) => `קצה ${i ? "ימני" : "שמאלי"} ${free ? "מבודד" : "בטמפרטורה 0"}`).join(", "), { size: 14, color: INK.soft }),
        text(560, 30, ltr(`t = ${t.toFixed(2)}`), { size: 17, bold: true }),
      ].join(""),
      handles: [{ id: "x", label: "הנקודה על המוט", x: p.X(x), y: p.Y(u(x)), color: INK.blue }],
      facts: [
        { id: "u", label: `הטמפרטורה ב-${ltr(`x = ${num(x)}`)}`, value: ltr(`u = ${num(u(x))}`) },
        { id: "average", label: "הטמפרטורה הממוצעת במוט", value: num(averageOf(u, L)) },
        ...(lone ? [{ id: "decay", label: "האיבר האיטי ביותר, חלק שנשאר ממנו", value: `${(100 * Math.exp(-lone.w * t)).toFixed(1)}%` }] : []),
      ],
      hint: "האפור הוא המצב בהתחלה. גוררים את הנקודה לאורך המוט. מוט אחר פותחים מהכלי \"הפרדת משתנים\"",
    };
  },
  controls: (s) => [
    pickExample(s, HEAT_EXAMPLES, KEYS, "המוט מהכלי"),
    timeSlider("heat", s),
    termsSlider(s),
    { kind: "check", label: "האיבר האיטי ביותר לבד", value: s.first, set: (first) => ({ ...s, first }) },
  ],
  drag: (s, _id, sx) => dragged("heat", s, sx),
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = Math.min(1, s.t + dt / 9);
    return { state: { ...s, t }, done: t >= 1 };
  },
};
const averageOf = (u: Fn, L: number) => { const M = 400; let sum = 0; for (let i = 0; i < M; i++) sum += u(((i + 0.5) / M) * L); return sum / M; };
function timeSlider<S extends Heat>(kind: Kind, s: S, g = ""): Control<S> {
  let shown = "";
  try { const k = known(kind, s, g); shown = timeOf(k, s).toFixed(2); } catch { /* the picture says what is wrong */ }
  return { kind: "slider", label: "הזמן t", value: s.t, text: shown, min: 0, max: 1, step: 0.005, set: (t) => ({ ...s, t }) };
}
const termsSlider = <S extends Heat>(s: S): Control<S> => ({ kind: "slider", label: "מספר האיברים בטור", value: s.n, text: String(Math.round(s.n)), min: 1, max: MOST, step: 1, set: (n) => ({ ...s, n }) });
function dragged<S extends Heat>(kind: Kind, s: S, sx: number, g = ""): S {
  const { plane, L } = known(kind, s, g);
  return { ...s, x: Number(Math.min(1, Math.max(0, plane.toX(sx) / L)).toFixed(3)) };
}

/** The part that moves to the right and the part that moves to the left. Their sum is the string, without what drifts. */
export function travelling(p: Separation, { fn, start, list }: Modes = modes(p, MOST)): { right: (x: number, t: number) => number; left: (x: number, t: number) => number } {
  const c = N.value(p.rate.n);
  const half = (sign: 1 | -1) => (x: number, t: number) => list.reduce((s, { mu, a, b }) => {
    const y = mu * (x - sign * c * t);
    return s + (fn === "sin" ? a * Math.sin(y) + sign * b * Math.cos(y) : a * Math.cos(y) - sign * b * Math.sin(y)) / 2;
  }, start / 2);
  return { right: half(1), left: half(-1) };
}
export const stringSim: Sim<Wave> = {
  id: "string",
  title: "מיתר רוטט",
  about: "משוואת הגלים על מיתר: סכום של גלים עומדים, שהוא גם שני גלים שרצים לשני הכיוונים וחוזרים מהקצוות",
  play: "מרטיטה את המיתר",
  initial: { rows: "x~0~1;2-x~1~2", g: "0", ends: "zero", rate: "1", t: 0, x: 0.5, n: MOST, first: false, running: true },
  draw(s) {
    let k: Known;
    try { k = known("wave", s, s.g); } catch (e) { return failed(e); }
    const { plane: p, L } = k;
    const t = timeOf(k, s);
    const u = solutionOf(k.p, firstOf(k, s.n));
    const x = at(k, s);
    const { fn, start, drift, list } = firstOf(k, 3);
    const run = travelling(k.p, firstOf(k, s.n));
    const w = list[0].w;
    return {
      svg: [
        axes(p),
        clipped([
          k.start,
          s.running ? thin(curve((z) => run.right(z, t), p, INK.orange, 0, L, true)) + thin(curve((z) => run.left(z, t), p, INK.green, 0, L, true)) : "",
          s.first ? list.map((m, i) => thin(curve((z) => start + drift * t + inTime("wave", m, t) * Math[fn](m.mu * z), p, [INK.purple, INK.red, INK.soft][i], 0, L, true))).join("") : "",
          curve((z) => u(z, t), p, INK.blue, 0, L, true),
          ...[0, L].map((z) => dot([p.X(z), p.Y(u(z, t))], INK.line, 5)),
        ].join(""), p.box),
        text(560, 30, ltr(`t = ${t.toFixed(2)}`), { size: 17, bold: true }),
      ].join(""),
      handles: [{ id: "x", label: "הנקודה על המיתר", x: p.X(x), y: p.Y(u(x, t)), color: INK.red }],
      facts: [
        { id: "u", label: `הגובה ב-${ltr(`x = ${num(x)}`)}`, value: ltr(`u = ${num(u(x, t))}`) },
        { id: "period", label: "זמן המחזור", value: ltr(`T = ${nice((2 * Math.PI) / w, 3).text}`) },
        { id: "modes", label: "שלושת הגלים העומדים הראשונים", value: ltr(list.map((m) => num(Math.hypot(m.a, m.b))).join(",  ")) },
      ],
      hint: s.running ? "הכתום רץ ימינה, הירוק שמאלה, והכחול הוא הסכום. מקצה קשור גל חוזר הפוך, ומקצה חופשי ישר" : "גוררים את הנקודה לאורך המיתר. מיתר אחר פותחים מהכלי \"הפרדת משתנים\"",
    };
  },
  controls: (s) => [
    pickExample(s, WAVE_EXAMPLES, [...KEYS, "g"], "המיתר מהכלי"),
    timeSlider("wave", s, s.g),
    termsSlider(s),
    { kind: "check", label: "גלים רצים", value: s.running, set: (running) => ({ ...s, running }) },
    { kind: "check", label: "גלים עומדים", value: s.first, set: (first) => ({ ...s, first }) },
  ],
  drag: (s, _id, sx) => dragged("wave", s, sx, s.g),
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = Math.min(1, s.t + dt / 8);
    return { state: { ...s, t }, done: t >= 1 };
  },
};
