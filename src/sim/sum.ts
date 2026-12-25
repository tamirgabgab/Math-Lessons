import { normalCdf } from "../stats/special";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, exactly, planeOf, rounded, type Box, type Fn } from "./plane";
import { dot, INK, line, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** `s` is the value of X + Y that is looked at. */
type State = { of: string; s: number };

export interface Pair {
  x: Fn;
  y: Fn;
  /** The law of the sum, and P(X + Y ≤ s). */
  sum: Fn;
  cdf: Fn;
  /** Values of the sum, and what the axis shows. */
  from: number;
  to: number;
  left: number;
  right: number;
  discrete?: boolean;
  /** For variables that depend on each other: what the convolution would wrongly give. */
  wrong?: Fn;
}
const on = (a: number, b: number, f: Fn): Fn => (x) => (x >= a && x <= b ? f(x) : 0);
const flat = on(0, 1, () => 1);
const decay = on(0, Infinity, (x) => Math.exp(-x));
const bell: Fn = (x) => Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI);
const face = on(1, 6, (x) => (Number.isInteger(x) ? 1 / 6 : 0));
const triangle = on(0, 2, (s) => (s <= 1 ? s : 2 - s));
export const PAIRS: Record<string, Pair> = {
  uniform: { x: flat, y: flat, sum: triangle, cdf: (s) => (s <= 0 ? 0 : s <= 1 ? (s * s) / 2 : s < 2 ? 1 - (2 - s) ** 2 / 2 : 1), from: 0, to: 2, left: -0.8, right: 2.4 },
  exponential: { x: decay, y: decay, sum: on(0, Infinity, (s) => s * Math.exp(-s)), cdf: (s) => (s <= 0 ? 0 : 1 - Math.exp(-s) * (1 + s)), from: 0, to: 7, left: -1.5, right: 7.3 },
  mixed: { x: flat, y: decay, sum: on(0, Infinity, (s) => (s <= 1 ? 1 - Math.exp(-s) : Math.exp(-s) * (Math.E - 1))), cdf: (s) => (s <= 0 ? 0 : s <= 1 ? s - 1 + Math.exp(-s) : 1 - (Math.E - 1) * Math.exp(-s)), from: 0, to: 5, left: -1.5, right: 5.2 },
  normal: { x: bell, y: bell, sum: (s) => Math.exp((-s * s) / 4) / Math.sqrt(4 * Math.PI), cdf: (s) => normalCdf(s / Math.SQRT2), from: -4.5, to: 4.5, left: -5, right: 5 },
  dice: { x: face, y: face, sum: on(2, 12, (s) => (Number.isInteger(s) ? (6 - Math.abs(s - 7)) / 36 : 0)), cdf: (s) => Array.from({ length: Math.max(0, Math.min(12, Math.floor(s)) - 1) }, (_, i) => (6 - Math.abs(i + 2 - 7)) / 36).reduce((a, b) => a + b, 0), from: 2, to: 12, left: -4.8, right: 12.8, discrete: true },
  same: { x: flat, y: flat, sum: on(0, 2, () => 1 / 2), cdf: (s) => Math.min(1, Math.max(0, s / 2)), from: 0, to: 2, left: -0.8, right: 2.4, wrong: triangle },
};
const EXAMPLES: Example<State>[] = [
  { title: "שתי אחידות בין 0 ל-1", state: { of: "uniform", s: 0.6 } },
  { title: "שתי קוביות", state: { of: "dice", s: 5 } },
  { title: "שתי מעריכיות", state: { of: "exponential", s: 1.5 } },
  { title: "אחידה ועוד מעריכית", state: { of: "mixed", s: 1.5 } },
  { title: "שתי נורמליות", state: { of: "normal", s: 1 } },
  { title: "Y = X, משתנים תלויים", against: true, state: { of: "same", s: 0.6 } },
];

const TOP: Box = { x: 24, y: 30, w: 592, h: 140 };
const LOW: Box = { x: 24, y: 212, w: 592, h: 146 };
const pairOf = (s: State) => PAIRS[s.of] ?? PAIRS.uniform;
/** The value that is looked at; a whole one for dice. */
const valueOf = (s: State) => { const d = pairOf(s); const v = Math.min(d.to, Math.max(d.from, s.s)); return d.discrete ? Math.round(v) : v; };

export const sumSim: Sim<State> = {
  id: "sum",
  title: "סכום של שני משתנים",
  about: "הופכים את ההתפלגות של Y ומחליקים אותה על זו של X. שטח המכפלה הוא ההתפלגות של הסכום בנקודה s",
  play: "מזיז את s",
  initial: { of: "uniform", s: 0.6 },
  draw(st) {
    const d = pairOf(st);
    const s = valueOf(st);
    const xs = Array.from({ length: 400 }, (_, i) => d.left + ((d.right - d.left) * (i + 0.5)) / 400);
    const whole = Array.from({ length: Math.floor(d.right) - Math.ceil(d.left) + 1 }, (_, i) => Math.ceil(d.left) + i);
    const grid = d.discrete ? whole : xs;
    const high = Math.max(...grid.map(d.x), ...grid.map(d.y)) * 1.2;
    const tall = Math.max(...grid.map(d.sum), ...(d.wrong ? grid.map(d.wrong) : [])) * 1.2;
    const p = planeOf(d.left, d.right, -high * 0.02, high, TOP);
    const q = planeOf(d.left, d.right, -tall * 0.02, tall, LOW);
    const other: Fn = (x) => d.y(s - x);
    const product: Fn = (x) => d.x(x) * other(x);
    const at = d.sum(s);
    const bars = (f: Fn, on: typeof p, color: string, width: number, shift: number, opacity = 0.25) => whole.map((k) => (f(k) > 0 ? rect(on.X(k) - width / 2 + shift, on.Y(f(k)), width, on.Y(0) - on.Y(f(k)), { color, fill: color, opacity, width: 1.4 }) : "")).join("");
    const area = (f: Fn): P[] => [[p.X(d.left), p.Y(0)], ...xs.map((x) => [p.X(x), p.Y(f(x))] as const), [p.X(d.right), p.Y(0)]];
    return {
      svg: [
        axes(p), axes(q),
        clipped(d.discrete
          ? bars(d.x, p, INK.blue, 13, -7) + bars(other, p, INK.red, 13, 7)
          : [poly(area(product), { color: "none", fill: d.wrong ? INK.soft : INK.green, opacity: 0.4 }, true), curve(d.x, p, INK.blue, d.left, d.right, true), curve(other, p, INK.red, d.left, d.right, true)].join(""), TOP),
        clipped(d.discrete
          ? bars(d.sum, q, INK.soft, 24, 0, 0.12) + bars((k) => (k <= s ? d.sum(k) : 0), q, INK.green, 24, 0, 0.4)
          : [
              d.wrong ? curve(d.wrong, q, "#ffa8a8", d.left, d.right, true) : "",
              curve(d.sum, q, "#ced4da", d.left, d.right, true),
              curve(d.sum, q, INK.green, d.left, s, true),
              line([q.X(s), q.Y(0)], [q.X(s), q.Y(at)], { color: INK.purple, width: 2.5 }),
            ].join(""), LOW),
        dot([q.X(s), q.Y(at)], INK.purple),
        text(34, 15, "X", { size: 16, bold: true, color: INK.blue }), text(120, 15, "Y הפוכה, מוזזת ב-s", { size: 14, color: INK.red }),
        text(610, 15, d.wrong ? "המכפלה חסרת משמעות כשיש תלות" : d.discrete ? "כופלים כל זוג עמודות ומחברים" : "המכפלה, והשטח שלה הוא הערך למטה", { size: 14, color: d.wrong ? INK.soft : INK.green, anchor: "end" }),
        text(610, 197, "ההתפלגות של X + Y", { size: 14, color: INK.green, anchor: "end" }),
        d.wrong ? text(34, 197, "מה שקונבולוציה הייתה נותנת", { size: 14, color: "#fa5252", anchor: "start" }) : "",
        text(q.X(s) + 14, q.Y(0) - 14, "s", { size: 17, bold: true, color: INK.purple }),
      ].join(""),
      handles: [{ id: "s", label: "הערך s", x: q.X(s), y: q.Y(0), color: INK.purple }],
      facts: [
        { id: "s", label: "s", value: String(Number(s.toFixed(2))) },
        { id: "value", label: d.discrete ? "P(X + Y = s)" : "הצפיפות של הסכום ב-s", value: d.discrete ? exactly(at) : rounded(at) },
        { id: "cdf", label: "P(X + Y ≤ s)", value: d.discrete ? exactly(d.cdf(s)) : rounded(d.cdf(s)) },
      ],
      ...(d.wrong ? { note: "X ו-Y תלויים, ולכן אסור להשתמש בקונבולוציה. כאן הסכום הוא 2X, והוא מתפלג אחיד בין 0 ל-2." } : {}),
    };
  },
  controls: (s) => [pickExample(s, EXAMPLES, ["of"])],
  drag(st, _handle, px) {
    const d = pairOf(st);
    const s = d.left + ((px - LOW.x) / LOW.w) * (d.right - d.left);
    return { ...st, s: Math.min(d.to, Math.max(d.from, Number(s.toFixed(d.to - d.from > 3 ? 1 : 2)))) };
  },
  start: (st) => { const d = pairOf(st); return valueOf(st) >= d.to - 1e-9 ? { ...st, s: d.from } : st; },
  step(st, dt) {
    const d = pairOf(st);
    const s = Math.max(d.from, st.s) + ((d.to - d.from) / (d.discrete ? 11 : 9)) * dt;
    return s >= d.to ? { state: { ...st, s: d.to }, done: true } : { state: { ...st, s }, done: false };
  },
};
