import { chart, poissonPmf } from "./poissonLimit";
import { rounded } from "./plane";
import { dot, INK, line, ltr, rect, text } from "./svg";
import { binomial, random } from "./trials";
import type { Handle, Sim } from "./types";

/** Arrivals of a Poisson process on a time axis, run after run. `run` may be a fraction while playing. */
type State = { mode: string; rate: number; p: number; from: number; to: number; n: number; run: number; seed: number };

/** The end of the time axis, and the most runs. */
export const TIME = 10;
export const MOST_RUNS = 1000;
const MODES = [["window", "ספירה בקטע"], ["split", "פיצול לשני סוגים"], ["given", "ידוע כמה הגיעו"]] as const;
const modeOf = (s: State) => (MODES.some(([id]) => id === s.mode) ? s.mode : "window");
const X = (t: number) => 40 + (t / TIME) * 560;
const runsOf = (s: State) => Math.min(MOST_RUNS, Math.max(1, Math.floor(s.run + 1e-9)));
const sizeOf = (s: State) => Math.min(20, Math.max(1, Math.round(s.n)));
/** The window, also when a saved state has its ends the other way. */
const windowOf = (s: State) => { const clamp = (t: number) => Math.min(TIME, Math.max(0, t)); return [clamp(Math.min(s.from, s.to)), clamp(Math.max(s.from, s.to))] as const; };

interface Arrival { t: number; /** Decides the type: the first when it is below p. */ u: number }
let kept: { key: string; next: () => number; runs: Arrival[][] } | null = null;
/** The first runs. When it's known that there were n arrivals, their times are uniform. */
export function runs(s: State): Arrival[][] {
  const n = modeOf(s) === "given" ? sizeOf(s) : 0;
  const key = `${s.seed}|${n || s.rate}|${n > 0}`;
  if (kept?.key !== key) kept = { key, next: random(s.seed), runs: [] };
  const { next, runs } = kept;
  while (runs.length < runsOf(s)) {
    const one: Arrival[] = [];
    if (n) for (let i = 0; i < n; i++) one.push({ t: TIME * next(), u: next() });
    else for (let t = -Math.log(1 - next()) / s.rate; t <= TIME; t -= Math.log(1 - next()) / s.rate) one.push({ t, u: next() });
    runs.push(one);
  }
  return runs.slice(0, runsOf(s));
}
/** What is counted in each run. */
export function counts(s: State): { a: number[]; b: number[] } {
  const [from, to] = windowOf(s);
  const all = runs(s);
  return modeOf(s) === "split"
    ? { a: all.map((r) => r.filter((x) => x.u < s.p).length), b: all.map((r) => r.filter((x) => x.u >= s.p).length) }
    : { a: all.map((r) => r.filter((x) => x.t > from && x.t <= to).length), b: [] };
}
const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const variance = (xs: number[]) => mean(xs.map((x) => x * x)) - mean(xs) ** 2;
export const correlation = (a: number[], b: number[]) => { const v = Math.sqrt(variance(a) * variance(b)); return v > 1e-12 ? (mean(a.map((x, i) => x * b[i])) - mean(a) * mean(b)) / v : null; };

const axis = (y: number, labels: boolean) => [
  line([X(0), y], [X(TIME), y], { color: INK.soft, width: 2 }),
  ...Array.from({ length: TIME + 1 }, (_, t) => line([X(t), y - 5], [X(t), y + 5], { color: INK.soft, width: 1.2 }) + (labels ? text(X(t), y + 19, String(t), { size: 13, color: INK.soft }) : "")),
].join("");
/** How often each value came, beside the law. */
function shares(x: number, w: number, top: number, found: number[], law: (k: number) => number, most: number) {
  const bars = Array.from({ length: most + 1 }, (_, k) => found.filter((c) => c === k).length / found.length);
  return chart(x, w, top, 344, bars, bars.map((_, k) => law(k)), String);
}
const reach = (m: number) => Math.max(5, Math.ceil(m + 3.6 * Math.sqrt(m)));

export const arrivals: Sim<State> = {
  id: "arrivals",
  title: "הגעות של תהליך פואסון",
  about: "הגעות על ציר זמן: כמה נופלות בקטע שגוררים, מה קורה כשמפצלים לשני סוגים, ואיפה הן כשיודעים כמה היו",
  play: "חוזר על הניסוי שוב ושוב",
  initial: { mode: "window", rate: 1.5, p: 0.4, from: 2, to: 5, n: 6, run: 1, seed: 1 },
  draw(s) {
    const all = runs(s);
    const last = all[all.length - 1];
    const { a, b } = counts(s);
    const repeats = { id: "runs", label: "חזרות על הניסוי", value: String(all.length) };
    if (modeOf(s) === "split") {
      const [ma, mb] = [s.rate * s.p * TIME, s.rate * (1 - s.p) * TIME];
      const r = correlation(a, b);
      const strip = (y: number, label: string, list: typeof last, color?: string) => text(610, y - 20, `${label}: ${ltr(String(list.length))}`, { size: 14, color, anchor: "end" }) + axis(y, y === 128) + list.map((x) => dot([X(x.t), y], x.u < s.p ? INK.blue : INK.orange, 5)).join("");
      return {
        svg: [
          strip(36, "כל ההגעות", last), strip(82, "סוג א", last.filter((x) => x.u < s.p), INK.blue), strip(128, "סוג ב", last.filter((x) => x.u >= s.p), INK.orange),
          text(165, 172, "כמה מסוג א", { size: 14, color: INK.blue }), text(475, 172, "כמה מסוג ב", { size: 14, color: INK.orange }),
          shares(30, 270, 188, a, (k) => poissonPmf(k, ma), reach(ma)),
          shares(340, 270, 188, b, (k) => poissonPmf(k, mb), reach(mb)),
        ].join(""),
        handles: [],
        facts: [
          repeats,
          { id: "a", label: "ממוצע סוג א", value: rounded(mean(a)) }, { id: "ea", label: "התוחלת λpT", value: rounded(ma) },
          { id: "b", label: "ממוצע סוג ב", value: rounded(mean(b)) }, { id: "eb", label: "התוחלת λ(1−p)T", value: rounded(mb) },
          { id: "r", label: "המתאם בין הספירות", value: all.length < 10 || r === null ? "עוד לא נמדד" : rounded(r) },
        ],
        hint: "המתאם בין שתי הספירות מתקרב לאפס: הן בלתי תלויות.",
      };
    }
    const [from, to] = windowOf(s);
    const given = modeOf(s) === "given";
    const n = sizeOf(s);
    const share = (to - from) / TIME;
    const m = given ? n * share : s.rate * (to - from);
    // the last runs, the newest one at the bottom
    const rows = all.slice(-6);
    const y = (i: number) => 128 - 15 * (rows.length - 1 - i);
    const top = y(0) - 14;
    const handle = (id: string, label: string, t: number): Handle => ({ id, label, x: X(t), y: 128, color: INK.red });
    return {
      svg: [
        rect(X(from), top, X(to) - X(from), 128 + 12 - top, { color: INK.red, fill: INK.red, opacity: 0.1, width: 1.2 }),
        axis(128, true),
        ...rows.flatMap((r, i) => r.map((x) => dot([X(x.t), y(i)], x.t > from && x.t <= to ? INK.red : INK.blue, i === rows.length - 1 ? 5 : 3.5))),
        text(610, 22, given ? `בכל שורה ${ltr(String(n))} הגעות עד זמן ${ltr(String(TIME))}` : `בקטע, בחזרה האחרונה: ${ltr(String(a[a.length - 1]))}`, { size: 15, anchor: "end" }),
        text(325, 172, "כמה הגעות היו בקטע, בכל החזרות", { size: 14, color: INK.blue }),
        shares(60, 520, 188, a, (k) => (given ? (binomial(n, share)[k] ?? 0) : poissonPmf(k, m)), given ? n : reach(m)),
        text(40, 22, given ? "בינומית" : "פואסון", { size: 15, color: INK.red, anchor: "start" }),
      ].join(""),
      handles: [handle("from", "תחילת הקטע", from), handle("to", "סוף הקטע", to)],
      facts: [
        repeats,
        { id: "mean", label: "ממוצע ההגעות בקטע", value: rounded(mean(a)) },
        { id: "e", label: given ? "התוחלת n·p" : "התוחלת λ·אורך הקטע", value: rounded(m) },
        given ? { id: "p", label: "p, חלק הקטע מכל הזמן", value: rounded(share) } : { id: "v", label: "השונות שנמדדה", value: all.length < 10 ? "עוד לא נמדד" : rounded(variance(a)) },
      ],
      hint: given ? "הקצב כבר לא משנה: ההגעות מפוזרות באופן אחיד." : "רק האורך של הקטע קובע, ולא המקום שלו.",
    };
  },
  controls: (s) => [
    { kind: "choice", label: "מה רואים", value: modeOf(s), options: MODES, set: (mode) => ({ ...s, mode, run: 1 }) },
    modeOf(s) === "given"
      ? { kind: "slider", label: "כמה הגעות היו", value: sizeOf(s), text: String(sizeOf(s)), min: 1, max: 20, step: 1, set: (n) => ({ ...s, n, run: 1 }) }
      : { kind: "slider", label: "הקצב λ", value: s.rate, text: String(s.rate), min: 0.5, max: 4, step: 0.5, set: (rate) => ({ ...s, rate, run: 1 }) },
    ...(modeOf(s) === "split" ? [{ kind: "slider" as const, label: "ההסתברות לסוג א", value: s.p, text: String(s.p), min: 0.1, max: 0.9, step: 0.1, set: (p: number) => ({ ...s, p: Number(p.toFixed(2)) }) }] : []),
    { kind: "button", label: "הגרלה חדשה", apply: () => ({ ...s, run: 1, seed: s.seed + 1 }) },
  ],
  drag(s, handle, x) {
    const [from, to] = windowOf(s);
    const t = Math.round(Math.min(TIME, Math.max(0, ((x - 40) / 560) * TIME)) * 10) / 10;
    return handle === "from" ? { ...s, from: Math.min(t, to - 0.2), to } : { ...s, from, to: Math.max(t, from + 0.2) };
  },
  start: (s) => (s.run >= MOST_RUNS ? { ...s, run: 1, seed: s.seed + 1 } : s),
  step(s, dt) {
    // slowly while single runs are followed by eye
    const run = s.run + (1.5 + s.run * 0.5) * dt;
    return run >= MOST_RUNS ? { state: { ...s, run: MOST_RUNS }, done: true } : { state: { ...s, run }, done: false };
  },
};
