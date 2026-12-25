import { student, Z } from "../stats/laws";
import { rounded } from "./plane";
import { INK, line, ltr, text } from "./svg";
import { random } from "./trials";
import type { Sim } from "./types";

/** `count` may be a fraction while playing. The samples come from the seed, so a state always gives the same picture. */
type State = { n: number; level: number; how: string; count: number; seed: number };

export const SAMPLES = 100;
const [MU, SIGMA] = [100, 15];
const [L, R, MID, HALF] = [70, 620, 206, 150];
/** Half of the visible range of the axis. */
const RANGE = 30;
const X = (i: number) => L + ((i + 0.5) / SAMPLES) * (R - L);
const Y = (v: number) => MID - (Math.min(RANGE, Math.max(-RANGE, v - MU)) / RANGE) * HALF;
const size = (s: State) => Math.min(100, Math.max(2, Math.round(s.n)));
const done = (s: State) => Math.min(SAMPLES, Math.max(0, Math.floor(s.count + 1e-9)));

/** Each sample has a stream of its own, so a larger n only adds observations to the same samples. */
function draws(seed: number, i: number, n: number): number[] {
  const next = random(seed * 1009 + i * 7919 + 1);
  return Array.from({ length: n }, () => MU + SIGMA * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()));
}

export interface Interval { mean: number; low: number; high: number; hit: boolean }
let kept: { key: string; list: Interval[] } | null = null;
export function intervals(s: State): Interval[] {
  const n = size(s);
  const key = [n, s.level, s.how, s.seed].join("|");
  if (kept?.key === key) return kept.list;
  const p = 1 - (1 - s.level / 100) / 2;
  const q = (s.how === "t" ? student(n - 1) : Z).quantile(p);
  const list = Array.from({ length: SAMPLES }, (_, i) => {
    const xs = draws(s.seed, i, n);
    const mean = xs.reduce((a, b) => a + b, 0) / n;
    const sd = s.how === "sigma" ? SIGMA : Math.sqrt(xs.reduce((a, x) => a + (x - mean) ** 2, 0) / (n - 1));
    const margin = (q * sd) / Math.sqrt(n);
    return { mean, low: mean - margin, high: mean + margin, hit: Math.abs(mean - MU) <= margin };
  });
  kept = { key, list };
  return list;
}

export const coverage: Sim<State> = {
  id: "coverage",
  title: "מה זה 95% ברווח סמך",
  about: "100 מדגמים ו-100 רווחי סמך: כמה מהם מכילים את התוחלת האמיתית",
  play: "דוגם מדגם אחרי מדגם",
  initial: { n: 10, level: 95, how: "t", count: 100, seed: 6 },
  draw(s) {
    const shown = intervals(s).slice(0, done(s));
    const missed = shown.filter((x) => !x.hit).length;
    return {
      svg: [
        ...[-20, 0, 20].map((d) => text(L - 12, Y(MU + d), String(MU + d), { size: 14, anchor: "end", color: d ? INK.soft : INK.line })),
        line([L, MID - HALF], [L, MID + HALF], { color: INK.grid, width: 1.5 }),
        ...shown.map((x, i) => line([X(i), Y(x.low)], [X(i), Y(x.high)], { color: x.hit ? INK.blue : INK.red, width: x.hit ? 2 : 3.5 })),
        ...shown.map((x, i) => line([X(i) - 1.6, Y(x.mean)], [X(i) + 1.6, Y(x.mean)], { color: x.hit ? INK.line : INK.red, width: 2 })),
        line([L, MID], [R, MID], { color: INK.green, width: 2.5 }),
        text(R, 24, `התוחלת האמיתית: ${ltr("μ = 100")}`, { size: 16, color: INK.green, anchor: "end" }),
        text(L, 24, `n = ${size(s)}`, { size: 17, bold: true, anchor: "start" }),
        text((L + R) / 2, 370, "כל קו הוא רווח סמך ממדגם אחר. באדום: רווח שלא מכיל את התוחלת", { size: 14, color: INK.soft }),
      ].join(""),
      handles: [],
      facts: [
        { id: "count", label: "רווחים עד עכשיו", value: String(shown.length) },
        { id: "missed", label: "לא מכילים את התוחלת", value: String(missed) },
        { id: "share", label: "מכילים את התוחלת", value: shown.length ? `${rounded((100 * (shown.length - missed)) / shown.length, 1)}%` : "" },
      ].filter((f) => f.value),
      ...(s.how === "wrong" ? { note: size(s) < 30 ? "כאן משתמשים ב-S אבל לוקחים ערך קריטי של Z. הרווחים קצרים מדי, ולכן הם מפספסים יותר ממה שהרמה מבטיחה." : "כש-n גדול ההבדל בין Z ל-t קטן, ולכן הטעות כמעט לא נראית." } : {}),
    };
  },
  controls: (s) => [
    { kind: "choice", label: "רמת הסמך", value: String(s.level), options: [["80", "80%"], ["90", "90%"], ["95", "95%"], ["99", "99%"]], set: (v) => ({ ...s, level: Number(v) }) },
    { kind: "choice", label: "איך בונים את הרווח", value: s.how, options: [["t", "σ לא ידועה: S ו-t"], ["sigma", "σ ידועה: Z"], ["wrong", "טעות נפוצה: S עם Z"]], set: (how) => ({ ...s, how }) },
    { kind: "slider", label: "גודל כל מדגם n", value: s.n, text: String(size(s)), min: 2, max: 100, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "button", label: "100 מדגמים חדשים", apply: () => ({ ...s, seed: (s.seed % 100_000) + 1, count: SAMPLES }) },
  ],
  drag: (s) => s,
  start: (s) => (s.count >= SAMPLES ? { ...s, count: 0, seed: (s.seed % 100_000) + 1 } : s),
  step(s, dt) {
    const count = Math.min(SAMPLES, s.count + 12 * dt);
    return { state: { ...s, count }, done: count >= SAMPLES };
  },
};
