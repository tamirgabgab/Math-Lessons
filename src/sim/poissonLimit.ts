import { lnFactorial } from "../stats/special";
import { exactly, niceStep, rounded } from "./plane";
import { dot, INK, line, ltr, poly, rect, text, type P } from "./svg";
import { binomial, random } from "./trials";
import type { Sim } from "./types";

/** `n` trials and `t` units of time may be fractions while playing. */
type State = { mode: string; rate: number; p: number; n: number; t: number; seed: number };

export const MOST_TRIALS = 200;
export const MOST_TIME = 400;
const MODES = [["fixed", "np קבוע"], ["free", "נגדית: p קבוע ו-np גדל"], ["times", "הגעות לאורך זמן"]] as const;
const modeOf = (s: State) => (MODES.some(([id]) => id === s.mode) ? s.mode : "fixed");
const least = (s: State) => (modeOf(s) === "fixed" ? Math.ceil(s.rate) + 1 : 2);
const trialsOf = (s: State) => Math.min(MOST_TRIALS, Math.max(least(s), Math.floor(s.n + 1e-9)));

export const poissonPmf = (k: number, mean: number) => Math.exp(-mean + k * Math.log(mean) - lnFactorial(k));

export function compare(s: State): { n: number; p: number; mean: number; binomial: number[]; poisson: number[]; gap: number } {
  const n = trialsOf(s);
  const p = modeOf(s) === "free" ? s.p : s.rate / n;
  const mean = n * p;
  const list = binomial(n, p);
  const K = Math.max(8, Math.ceil(mean + 4 * Math.sqrt(mean)));
  const bars = Array.from({ length: K + 1 }, (_, k) => list[k] ?? 0);
  const poisson = bars.map((_, k) => poissonPmf(k, mean));
  return { n, p, mean, binomial: bars, poisson, gap: Math.max(...bars.map((b, k) => Math.abs(b - poisson[k]))) };
}

let kept: { key: string; times: number[] } | null = null;
/** The arrival times up to MOST_TIME: the waiting times between them are exponential. */
function arrivals(s: State): number[] {
  const key = `${s.seed}|${s.rate}`;
  if (kept?.key !== key) {
    const next = random(s.seed);
    const times: number[] = [];
    for (let t = 0; ; ) { t += -Math.log(1 - next()) / s.rate; if (t > MOST_TIME) break; times.push(t); }
    kept = { key, times };
  }
  return kept.times;
}
/** What was seen by time t: how many arrivals in each whole unit, and the waiting times. */
export function seen(s: State): { counts: number[]; gaps: number[]; times: number[] } {
  const t = Math.min(MOST_TIME, Math.max(0, s.t));
  const times = arrivals(s).filter((x) => x <= t);
  const counts = new Array<number>(Math.floor(t + 1e-9)).fill(0);
  for (const x of times) if (Math.floor(x) < counts.length) counts[Math.floor(x)]++;
  return { times, counts, gaps: times.map((x, i) => x - (times[i - 1] ?? 0)) };
}
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);

export function chart(x: number, w: number, top: number, floor: number, bars: number[], theory: number[], label: (i: number) => string, curve?: P[]): string {
  const high = Math.max(...bars, ...theory, 1e-9) * 1.08;
  const step = w / bars.length;
  const Y = (v: number) => floor - (Math.min(v, high) / high) * (floor - top);
  const every = Math.max(1, Math.ceil(bars.length / (w / 26)));
  const grid = niceStep(high, 3);
  return [
    ...Array.from({ length: Math.floor(high / grid) }, (_, i) => line([x, Y((i + 1) * grid)], [x + w, Y((i + 1) * grid)], { color: INK.grid, width: 1 })),
    ...bars.map((v, i) => (v > 0 ? rect(x + i * step + step * 0.08, Y(v), step * 0.84, floor - Y(v), { color: INK.blue, fill: INK.blue, opacity: 0.25, width: step < 8 ? 0.7 : 1.4 }) : "")),
    line([x - 4, floor], [x + w + 4, floor], { color: INK.soft, width: 1.5 }),
    ...bars.map((_, i) => (i % every === 0 && label(i) ? text(x + (i + 0.5) * step, floor + 16, label(i), { size: 13, color: INK.soft }) : "")),
    ...(curve ? [poly(curve.map(([u, v]) => [x + u * w, Y(v)] as const), { color: INK.red, width: 2.5 })] : [
      poly(theory.map((v, i) => [x + (i + 0.5) * step, Y(v)] as const), { color: INK.red, width: 1.6, dashed: true }),
      ...theory.map((v, i) => dot([x + (i + 0.5) * step, Y(v)], INK.red, step < 9 ? 2.4 : 4)),
    ]),
  ].join("");
}

export const poissonLimit: Sim<State> = {
  id: "poisson",
  title: "מבינומית לפואסון",
  about: "הרבה ניסיונות והצלחה נדירה: כש-np קבוע הבינומית מתקרבת לפואסון. לאורך זמן רואים גם את המעריכית",
  play: "מגדיל את n, או מריץ את הזמן",
  initial: { mode: "fixed", rate: 3, p: 0.4, n: 6, t: 10, seed: 1 },
  draw(s) {
    if (modeOf(s) === "times") {
      const t = Math.min(MOST_TIME, Math.max(0, s.t));
      const { counts, gaps, times } = seen(s);
      const from = Math.max(0, t - 10);
      const X = (u: number) => 30 + ((u - from) / 10) * 580;
      const K = Math.max(6, Math.ceil(s.rate + 3.5 * Math.sqrt(s.rate)));
      const share = Array.from({ length: K + 1 }, (_, k) => (counts.length ? counts.filter((c) => c === k).length / counts.length : 0));
      const w = 0.4 / s.rate;
      const BINS = 12;
      const dense = Array.from({ length: BINS }, (_, i) => (gaps.length ? gaps.filter((g) => g >= i * w && g < (i + 1) * w).length / gaps.length / w : 0));
      const [a, b] = [mean(counts), mean(gaps)];
      return {
        svg: [
          line([30, 62], [610, 62], { color: INK.soft, width: 2 }),
          ...Array.from({ length: 12 }, (_, i) => Math.ceil(from) + i).filter((u) => u <= from + 10 + 1e-9).flatMap((u) => [line([X(u), 54], [X(u), 70], { color: INK.soft, width: 1.5 }), text(X(u), 84, String(u), { size: 13, color: INK.soft })]),
          ...times.filter((u) => u >= from).map((u) => dot([X(u), 62], INK.blue, 5.5)),
          text(610, 26, "כל נקודה היא הגעה, למשל לקוח בתור", { size: 16, anchor: "end" }),
          text(300, 126, "כמה הגיעו ביחידת זמן", { size: 15, color: INK.blue, anchor: "end" }),
          text(610, 126, "זמן ההמתנה להגעה הבאה", { size: 15, color: INK.blue, anchor: "end" }),
          chart(30, 270, 145, 330, share, share.map((_, k) => poissonPmf(k, s.rate)), String),
          chart(340, 270, 145, 330, dense, [s.rate], () => "", Array.from({ length: 61 }, (_, i) => { const u = i / 60; return [u, s.rate * Math.exp(-s.rate * u * BINS * w)] as const; })),
          ...Array.from({ length: 5 }, (_, i) => { const u = (i * BINS * w) / 4; return text(340 + (270 * i) / 4, 346, String(Number(u.toFixed(2))), { size: 13, color: INK.soft }); }),
          text(165, 366, "פואסון", { size: 15, color: INK.red }), text(475, 366, "מעריכית", { size: 15, color: INK.red }),
        ].join(""),
        handles: [],
        facts: [
          { id: "count", label: "ממוצע ההגעות ליחידת זמן", value: a === null ? "עוד לא נמדד" : rounded(a) },
          { id: "rate", label: "הקצב λ", value: String(s.rate) },
          { id: "gap", label: "ממוצע זמני ההמתנה", value: b === null ? "עוד לא נמדד" : rounded(b) },
          { id: "wait", label: "התוחלת 1/λ", value: exactly(1 / s.rate) },
        ],
      };
    }
    const c = compare(s);
    return {
      svg: [
        chart(40, 565, 74, 340, c.binomial, c.poisson, String),
        text(40, 30, `n = ${c.n}`, { size: 22, bold: true, anchor: "start" }),
        text(610, 22, "בינומית B(n, p)", { size: 15, color: INK.blue, anchor: "end" }),
        text(610, 46, "פואסון עם אותה תוחלת", { size: 15, color: INK.red, anchor: "end" }),
      ].join(""),
      handles: [],
      facts: [
        { id: "p", label: "p", value: rounded(c.p, 4) },
        { id: "mean", label: "התוחלת np", value: rounded(c.mean) },
        { id: "gap", label: "ההפרש הגדול ביותר", value: rounded(c.gap, 4) },
        { id: "vb", label: "שונות הבינומית np(1−p)", value: rounded(c.mean * (1 - c.p)) },
        { id: "vp", label: "שונות פואסון", value: rounded(c.mean) },
      ],
      ...(modeOf(s) === "free" ? { hint: `p לא קטן, ולכן אין התקרבות: השונות של הבינומית נשארת פי ${ltr(String(Number((1 - s.p).toFixed(2))))} מזו של פואסון.` } : {}),
    };
  },
  controls: (s) => [
    { kind: "choice", label: "מה רואים", value: modeOf(s), options: MODES, set: (mode) => ({ ...s, mode, n: mode === "free" ? 5 : Math.ceil(s.rate) + 3 }) },
    modeOf(s) === "free"
      ? { kind: "slider", label: "ההסתברות p", value: s.p, text: String(s.p), min: 0.1, max: 0.9, step: 0.1, set: (p) => ({ ...s, p: Number(p.toFixed(2)) }) }
      : { kind: "slider", label: "הקצב λ", value: s.rate, text: String(s.rate), min: 0.5, max: 10, step: 0.5, set: (rate) => ({ ...s, rate, ...(modeOf(s) === "fixed" ? { n: Math.max(s.n, Math.ceil(rate) + 1) } : {}) }) },
    ...(modeOf(s) === "times"
      ? [{ kind: "button" as const, label: "הגרלה חדשה", apply: () => ({ ...s, t: 0, seed: s.seed + 1 }) }]
      : [{ kind: "slider" as const, label: "מספר הניסיונות n", value: trialsOf(s), text: String(trialsOf(s)), min: least(s), max: MOST_TRIALS, step: 1, set: (n: number) => ({ ...s, n }) }]),
  ],
  drag: (s) => s,
  start: (s) => (modeOf(s) === "times" ? (s.t >= MOST_TIME ? { ...s, t: 0, seed: s.seed + 1 } : s) : s.n >= MOST_TRIALS ? { ...s, n: least(s) } : s),
  step(s, dt) {
    if (modeOf(s) === "times") {
      // slowly while single arrivals are followed by eye
      const t = s.t + (1.2 + s.t * 0.12) * dt;
      return t >= MOST_TIME ? { state: { ...s, t: MOST_TIME }, done: true } : { state: { ...s, t }, done: false };
    }
    const n = Math.max(s.n, least(s)) * (1 + 0.3 * dt);
    return n >= MOST_TRIALS ? { state: { ...s, n: MOST_TRIALS }, done: true } : { state: { ...s, n }, done: false };
  },
};
