import { nice } from "../draw/nice";
import { niceStep, rounded } from "./plane";
import { circle, INK, line, ltr, poly, rect, text } from "./svg";
import type { Sim } from "./types";

/** `count` may be a fraction while playing. A state always gives the same results, because they come from its seed. */
type State = { mode: string; coin: string; p: number; k: number; count: number; seed: number };

export const MOST = 2000;
const BOX = { x: 52, y: 58, w: 560, h: 268 };
const chance = (s: State) => (s.coin === "coin" ? 1 / 2 : s.coin === "die" ? 1 / 6 : Math.min(1, Math.max(0, s.p)));
const size = (s: State) => Math.min(20, Math.max(2, Math.round(s.k)));
const done = (s: State) => Math.min(MOST, Math.max(0, Math.floor(s.count + 1e-9)));

/** mulberry32: small, fast, and the same everywhere. */
export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let kept: { key: string; hits: Uint8Array } | null = null;
/** Every throw of the experiment, 1 for a success. */
function throws(seed: number, p: number, length: number): Uint8Array {
  const key = `${seed}|${p}|${length}`;
  if (kept?.key !== key) {
    const next = random(seed);
    kept = { key, hits: Uint8Array.from({ length }, () => (next() < p ? 1 : 0)) };
  }
  return kept.hits;
}

/** How many successes there were after each throw. */
export function running(s: State): number[] {
  const hits = throws(s.seed, chance(s), MOST);
  let sum = 0;
  return Array.from({ length: done(s) }, (_, i) => (sum += hits[i]));
}
/** Successes in every series of k throws. */
export function series(s: State): number[] {
  const k = size(s);
  const hits = throws(s.seed, chance(s), MOST * k);
  return Array.from({ length: done(s) }, (_, i) => hits.subarray(i * k, (i + 1) * k).reduce((a, b) => a + b, 0));
}
export function binomial(k: number, p: number): number[] {
  const out = [(1 - p) ** k];
  if (p >= 1) return Array.from({ length: k + 1 }, (_, i) => Number(i === k));
  for (let i = 1; i <= k; i++) out.push((out[i - 1] * (k - i + 1) * p) / (i * (1 - p)));
  return out;
}

const share = (v: number) => nice(v).text;
const Y = (v: number, top = 1) => BOX.y + BOX.h * (1 - v / top);
const yAxis = (top: number) => {
  const step = niceStep(top, 5);
  return Array.from({ length: Math.floor(top / step + 1e-9) + 1 }, (_, i) => i * step).flatMap((v) => [
    line([BOX.x, Y(v, top)], [BOX.x + BOX.w, Y(v, top)], { color: v ? INK.grid : INK.soft, width: v ? 1 : 1.5 }),
    text(BOX.x - 8, Y(v, top), String(Number(v.toFixed(4))), { size: 13, color: INK.soft, anchor: "end" }),
  ]);
};
/** The last throws, newest on the left. */
const last = (hits: readonly number[], x: number) => hits.map((h, i) => circle([x + i * 19, 22], 7, { color: INK.blue, fill: h ? INK.blue : "none", width: 1.6 }));

function drawShare(s: State, shown: (f: string) => boolean): string {
  const sums = running(s);
  const n = sums.length;
  const p = chance(s);
  const most = Math.max(50, n * 1.04);
  const X = (i: number) => BOX.x + (BOX.w * i) / most;
  const every = Math.max(1, Math.floor(n / 400));
  const points = sums.flatMap((h, i) => (i % every === 0 || i === n - 1 ? [[X(i + 1), Y(h / (i + 1))] as const] : []));
  const step = niceStep(most, 6);
  return [
    ...yAxis(1),
    ...Array.from({ length: Math.floor(most / step) }, (_, i) => text(X((i + 1) * step), BOX.y + BOX.h + 16, String((i + 1) * step), { size: 13, color: INK.soft })),
    shown("p") ? line([BOX.x, Y(p)], [BOX.x + BOX.w, Y(p)], { color: INK.red, dashed: true, width: 2 }) : "",
    points.length > 1 ? poly(points, { color: INK.blue, width: 2.5 }) : "",
    points.length ? circle(points[points.length - 1], 5, { color: INK.blue, fill: INK.blue }) : "",
    ...last([...throws(s.seed, p, MOST).subarray(Math.max(0, n - 14), n)].reverse(), 40),
    text(620, 22, `מספר ההטלות: ${ltr(String(n))}`, { size: 18, bold: true, anchor: "end" }),
    text(BOX.x + BOX.w / 2, 362, "מספר ההטלות", { size: 14, color: INK.soft }),
    text(620, 46, "שכיחות יחסית", { size: 14, color: INK.blue, anchor: "end" }),
  ].join("");
}

function drawSeries(s: State, shown: (f: string) => boolean): string {
  const k = size(s);
  const p = chance(s);
  const all = series(s);
  const counts = Array.from({ length: k + 1 }, () => 0);
  for (const h of all) counts[h]++;
  const theory = binomial(k, p);
  const seen = counts.map((c) => c / (all.length || 1));
  // the scale depends on the theory, so it doesn't move while playing, except for a few wild first series
  const top = Math.min(1, Math.max(Math.max(...theory) * 1.5, ...(all.length > 20 ? seen : [])));
  const slot = BOX.w / (k + 1);
  const hits = throws(s.seed, p, MOST * k);
  return [
    ...yAxis(top),
    ...seen.map((v, i) => rect(BOX.x + i * slot + slot * 0.14, Y(Math.min(v, top), top), slot * 0.72, BOX.y + BOX.h - Y(Math.min(v, top), top), { color: INK.blue, fill: INK.blue, opacity: 0.35, width: 1.5 })),
    ...counts.map((_, i) => text(BOX.x + (i + 0.5) * slot, BOX.y + BOX.h + 16, String(i), { size: 14, color: INK.soft })),
    ...(shown("theory") ? [poly(theory.map((v, i) => [BOX.x + (i + 0.5) * slot, Y(v, top)] as const), { color: INK.red, width: 1.5, dashed: true }), ...theory.map((v, i) => circle([BOX.x + (i + 0.5) * slot, Y(v, top)], 4.5, { color: INK.red, fill: INK.red }))] : []),
    ...(all.length ? last([...hits.subarray((all.length - 1) * k, all.length * k)], 24) : []),
    text(620, 22, `מספר הסדרות: ${ltr(String(all.length))}`, { size: 18, bold: true, anchor: "end" }),
    text(BOX.x + BOX.w / 2, 362, `מספר ההצלחות בסדרה של ${ltr(String(k))} הטלות`, { size: 14, color: INK.soft }),
  ].join("");
}

const fresh = (s: State): State => ({ ...s, count: 0, seed: Math.floor(Math.random() * 1e9) });
const more = (s: State, by: number): State => ({ ...s, count: Math.min(MOST, done(s) + by) });

export const trials: Sim<State> = {
  id: "trials",
  title: "הטלות חוזרות",
  about: "השכיחות היחסית מתקרבת להסתברות, וההצלחות בסדרה מתפלגות בינומית",
  play: "מטיל שוב ושוב",
  initial: { mode: "share", coin: "coin", p: 0.3, k: 10, count: 0, seed: 1 },
  draw(s, shown) {
    const p = chance(s);
    if (s.mode === "series") {
      const all = series(s);
      const k = size(s);
      return {
        svg: drawSeries(s, shown),
        handles: [],
        facts: [
          { id: "mean", label: "ממוצע ההצלחות בסדרה", value: all.length ? rounded(all.reduce((a, b) => a + b, 0) / all.length, 2) : "עוד לא הטלנו" },
          { id: "expected", label: "התוחלת np", value: `${k} · ${share(p)} = ${share(k * p)}` },
          { id: "theory", label: "ההתפלגות הבינומית", value: `n = ${k}, p = ${share(p)}` },
        ],
      };
    }
    const sums = running(s);
    const n = sums.length;
    return {
      svg: drawShare(s, shown),
      handles: [],
      facts: [
        { id: "share", label: "השכיחות היחסית", value: n ? `${sums[n - 1]}/${n} ${rounded(sums[n - 1] / n).replace(/^(?!≈)/, "= ")}` : "עוד לא הטלנו" },
        { id: "p", label: "ההסתברות p", value: share(p) },
        { id: "gap", label: "המרחק ביניהן", value: n ? rounded(Math.abs(sums[n - 1] / n - p)) : "עוד לא הטלנו" },
      ],
    };
  },
  controls: (s) => [
    { kind: "choice", label: "מה מודדים", value: s.mode, options: [["share", "שכיחות יחסית"], ["series", "הצלחות בסדרה"]], set: (mode) => ({ ...s, mode, count: 0 }) },
    { kind: "choice", label: "הניסוי", value: s.coin, options: [["coin", "מטבע"], ["die", "קובייה, יוצא 6"], ["other", "הסתברות אחרת"]], set: (coin) => fresh({ ...s, coin }) },
    ...(s.coin === "other" ? [{ kind: "slider" as const, label: "ההסתברות להצלחה", value: s.p, text: String(s.p), min: 0.05, max: 0.95, step: 0.05, set: (p: number) => fresh({ ...s, p: Number(p.toFixed(2)) }) }] : []),
    ...(s.mode === "series" ? [{ kind: "slider" as const, label: "הטלות בכל סדרה", value: size(s), text: String(size(s)), min: 2, max: 20, step: 1, set: (k: number) => fresh({ ...s, k }) }] : []),
    { kind: "button", label: s.mode === "series" ? "סדרה אחת" : "הטלה אחת", apply: () => more(s, 1) },
    { kind: "button", label: "עוד 100", apply: () => more(s, 100) },
    { kind: "button", label: "התחל מחדש", apply: () => fresh(s) },
  ],
  drag: (s) => s,
  start: (s) => (done(s) >= MOST ? fresh(s) : s),
  step(s, dt) {
    const count = s.count + (3 + s.count * 0.7) * dt;
    return count >= MOST ? { state: { ...s, count: MOST }, done: true } : { state: { ...s, count }, done: false };
  },
};
