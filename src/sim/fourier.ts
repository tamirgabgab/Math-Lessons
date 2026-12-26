import * as F from "../fourier/num";
import { readLine, type Problem } from "../fourier/read";
import { jumps, partial, seriesOf, valueOf, type Series } from "../fourier/solve";
import { nice } from "../draw/nice";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, planeOf } from "./plane";
import { dot, formula, INK, line, ltr, text } from "./svg";
import type { Sim } from "./types";

/** The partial sums of a Fourier series come close to the function. The rows are written as in `rowsOf`. */
type State = { rows: string; n: number; x: number; term: boolean; bars: boolean; clock: number };
const r = String.raw;
export const EXAMPLES: Example<State>[] = [
  { title: "גל ריבועי", state: { rows: "-1~-π~0;1~0~π", n: 5, x: 1 } },
  { title: "f(x) = x", state: { rows: "x~-π~π", n: 5, x: 2 } },
  { title: "f(x) = |x|", state: { rows: r`\left|x\right|~-π~π`, n: 3, x: 0 } },
  { title: "f(x) = x²", state: { rows: "x^2~-π~π", n: 4, x: 3 } },
  { title: "חצי גל של סינוס", state: { rows: r`0~-π~0;\sin x~0~π`, n: 4, x: 1.5 } },
  { title: "מחזור 4", state: { rows: "0~-2~0;1~0~1;0~1~2", n: 8, x: 0.5 } },
  { title: "e^x", state: { rows: "e^x~-π~π", n: 8, x: 1 } },
  { title: "פולינום ממעלה 3", state: { rows: "x^3-π^2x~-π~π", n: 2, x: 1.5 } },
];
/** What to look at in the ready functions. */
const LOOK: Record<string, string> = {
  ["-1~-π~0;1~0~π"]: "בקפיצה הסכום עובר תמיד את הפונקציה בערך ב-9% מגובה הקפיצה, גם כש-n גדול. זו תופעת גיבס",
  ["x~-π~π"]: "בקצות המחזור יש קפיצה, והסכום עובר שם דרך האמצע שלה",
  [r`\left|x\right|~-π~π`]: "אין קפיצות, ולכן המקדמים קטנים כמו 1/n² והסכום מתקרב מהר",
  ["x^3-π^2x~-π~π"]: "הפונקציה המחזורית חלקה יותר, ולכן שני איברים כבר כמעט מכסים אותה",
};
const MOST = 40;
const num = (v: number) => nice(v, 3).text;
interface Known { p: Problem; s: Series; low: number; high: number; sums: ((x: number) => number)[] }
const cache = new Map<string, Known>();
function known(rows: string): Known {
  let k = cache.get(rows);
  if (!k) {
    const p = readLine(rows);
    const s = seriesOf(p);
    const L = F.value(p.L);
    const ys = Array.from({ length: 200 }, (_, i) => p.at(-L + (2 * L * (i + 0.5)) / 200));
    k = { p, s, low: Math.min(...ys, 0), high: Math.max(...ys, 0), sums: [] };
    if (cache.size > 12) cache.clear();
    cache.set(rows, k);
  }
  return k;
}
const sumTo = (k: Known, n: number) => (k.sums[n] ??= partial(k.s, n));
function planeFor(k: Known) {
  const L = F.value(k.p.L);
  const room = (k.high - k.low) * 0.28 || 1;
  return planeOf(-1.75 * L, 1.75 * L, k.low - room, k.high + 1.9 * room);
}
export const fourierSim: Sim<State> = {
  id: "fourier",
  title: "טור פורייה מתקרב לפונקציה",
  about: "הסכום של n האיברים הראשונים בטור פורייה, ואיך הוא מתקרב לפונקציה ומתנהג בקפיצה",
  play: "מוסיפה איבר אחרי איבר",
  initial: { rows: "-1~-π~0;1~0~π", n: 5, x: 1, term: false, bars: true, clock: 0 },
  draw(s) {
    let k: Known;
    try { k = known(s.rows); } catch (e) { return { svg: text(320, 190, "אין פונקציה להצגה", { size: 18 }), handles: [], facts: [], note: (e as Error).message }; }
    const p = planeFor(k);
    const L = F.value(k.p.L);
    const n = Math.round(s.n);
    const S = sumTo(k, n);
    const w = Math.PI / L;
    const [a, b] = [n ? valueOf(k.s, "cos", n) : 0, n ? valueOf(k.s, "sin", n) : 0];
    const last = (x: number) => a * Math.cos(n * w * x) + b * Math.sin(n * w * x);
    const cuts = jumps(k.p).flatMap((j) => [-2, 0, 2].map((m) => [F.value(j.x) + m * L, (F.value(j.left) + F.value(j.right)) / 2] as const)).filter(([x]) => x > p.left && x < p.right);
    // f is drawn between its jumps, so that a jump isn't a vertical line
    const ends = [p.left, ...cuts.map(([x]) => x).sort((u, v) => u - v), p.right];
    const pieces = ends.slice(1).map((end, i) => curve((x) => (x > ends[i] + 1e-6 * L && x < end - 1e-6 * L ? k.p.at(x) : NaN), p, INK.soft)).join("");
    const [fx, sx] = [k.p.at(s.x), S(s.x)];
    let high = -Infinity;
    for (let i = 0; i <= 1600; i++) high = Math.max(high, S(-L + (2 * L * i) / 1600));
    // Parseval gives the part of the energy that is still missing
    const M = 1200;
    let [whole, rest] = [0, 0];
    for (let i = 0; i < M; i++) { const x = -L + (2 * L * (i + 0.5)) / M; whole += k.p.at(x) ** 2; rest += (k.p.at(x) - S(x)) ** 2; }
    const size = Array.from({ length: Math.min(12, MOST) }, (_, i) => Math.hypot(valueOf(k.s, "cos", i + 1), valueOf(k.s, "sin", i + 1)));
    const top = Math.max(...size) || 1;
    const biggest = Math.max(...jumps(k.p).map((j) => Math.abs(F.value(j.left) - F.value(j.right))), 0);
    return {
      svg: [
        axes(p),
        clipped([
          pieces,
          s.term && n ? curve(last, p, INK.green).replace('stroke-width="3"', 'stroke-width="1.8"') : "",
          curve(S, p, INK.blue),
          ...cuts.map(([x, y]) => dot([p.X(x), p.Y(y)], INK.orange, 4.5)),
          line([p.X(s.x), p.Y(fx)], [p.X(s.x), p.Y(sx)], { color: INK.red, width: 2.5 }),
        ].join("")),
        s.bars ? size.map((v, i) => { const x = 480 + i * 11; return line([x, 62], [x, 62 - (44 * v) / top], { color: i < n ? INK.blue : INK.grid, width: 7 }); }).join("") + line([472, 63], [608, 63], { color: INK.soft, width: 1.5 }) + text(540, 80, "גודל המקדמים, n = 1 עד 12", { size: 13, color: INK.soft }) : "",
        formula(32, 18, `S_{${n}}(x)=\\frac{a_0}{2}+\\sum_{k=1}^{${n}}\\cdots`.replace(/\+\\sum.*$/, n ? `+\\sum_{k=1}^{${n}}\\left(a_k\\cos\\frac{k\\pi x}{L}+b_k\\sin\\frac{k\\pi x}{L}\\right)` : ""), INK.blue, 14),
      ].join(""),
      handles: [{ id: "x", label: "הנקודה שבודקים", x: p.X(s.x), y: p.Y(fx), color: INK.red }],
      facts: [
        { id: "x", label: `בנקודה ${ltr(`x = ${num(s.x)}`)}`, value: ltr(`f(x) = ${num(fx)},  Sₙ(x) = ${num(sx)}`) },
        { id: "term", label: `המקדמים ב-${ltr(`n = ${n}`)}`, value: n ? ltr(`a = ${num(a)},  b = ${num(b)}`) : "רק הממוצע a₀/2" },
        { id: "energy", label: "חלק מהאנרגיה (פרסבל) שכבר בסכום", value: `${((1 - rest / (whole || 1)) * 100).toFixed(1)}%` },
        ...(biggest ? [{ id: "gibbs", label: "הערך הגבוה ביותר של הסכום", value: ltr(`${num(high)},  max f = ${num(k.high)}`) }] : []),
      ],
      hint: `${LOOK[s.rows] ? `${LOOK[s.rows]}. ` : ""}גוררים את הנקודה האדומה לאורך הציר. פונקציה אחרת פותחים מהכלי "טורי פורייה"`,
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["rows"], "הפונקציה מהכלי"),
    { kind: "slider", label: "מספר האיברים n", value: s.n, text: String(Math.round(s.n)), min: 0, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "check", label: "האיבר האחרון לבד", value: s.term, set: (term) => ({ ...s, term }) },
    { kind: "check", label: "גודל המקדמים", value: s.bars, set: (bars) => ({ ...s, bars }) },
  ],
  drag(s, _id, sx) {
    const p = planeFor(known(s.rows));
    return { ...s, x: Number(Math.max(p.left, Math.min(p.right, p.toX(sx))).toFixed(3)) };
  },
  start: (s) => ({ ...s, n: s.n >= 25 ? 0 : s.n, clock: 0 }),
  step(s, dt) {
    const clock = s.clock + dt;
    const wait = s.n < 6 ? 0.8 : 0.3;
    if (clock < wait) return { state: { ...s, clock }, done: false };
    const n = Math.min(25, s.n + 1);
    return { state: { ...s, n, clock: 0 }, done: n >= 25 };
  },
};
