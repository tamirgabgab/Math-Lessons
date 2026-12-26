import { pickExample, type Example } from "./examples";
import { exactly, planeOf, axes, clipped } from "./plane";
import { arrow } from "./linear";
import { dot, formula, INK, line, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** The sum of an infinite geometric progression, as an area that is filled piece by piece. */
type State = { a: number; q: number; n: number; t: number };
const SQUARE = { x: 28, y: 40, side: 300 };
const RIGHT = { x: 372, y: 40, w: 252, h: 300 };
const MOST = 30;
const COLORS = [INK.blue, INK.orange, INK.green, INK.purple];
const EXAMPLES: Example<State>[] = [
  { title: "1 + 1/2 + 1/4 + …", state: { a: 1, q: 0.5 } },
  { title: "2 + 2/3 + 2/9 + …", state: { a: 2, q: 1 / 3 } },
  { title: "1 + 0.8 + 0.64 + …", state: { a: 1, q: 0.8 } },
  { title: "מנה שלילית: q = -1/2", state: { a: 3, q: -0.5 } },
  { title: "q גדול מ-1", state: { a: 1, q: 1.25 }, against: true },
  { title: "q = -1", state: { a: 1, q: -1 }, against: true },
];
export const term = (s: Pick<State, "a" | "q">, k: number) => s.a * s.q ** (k - 1);
export const partial = (s: Pick<State, "a" | "q">, n: number) => (s.q === 1 ? s.a * n : (s.a * (s.q ** n - 1)) / (s.q - 1));

/**
 * The pieces of a square whose whole area is S. Every piece takes the part 1 − q of what is left,
 * and leaves the part q, so the pieces are in the ratio of the terms for every q between 0 and 1.
 */
export function pieces(q: number, n: number, side = 1): { x: number; y: number; w: number; h: number }[] {
  const out: { x: number; y: number; w: number; h: number }[] = [];
  let left = { x: 0, y: 0, w: side, h: side };
  for (let k = 0; k < n; k++) {
    if (k % 2 === 0) {
      const w = left.w * (1 - q);
      out.push({ ...left, w });
      left = { ...left, x: left.x + w, w: left.w - w };
    } else {
      const h = left.h * (1 - q);
      out.push({ ...left, h });
      left = { ...left, y: left.y + h, h: left.h - h };
    }
  }
  return out;
}

export const seriesArea: Sim<State> = {
  id: "series-area",
  title: "סכום הנדסי אינסופי כשטח",
  about: "כל איבר הוא חלק מריבוע ששטחו הסכום האינסופי. החלקים ממלאים אותו, ואף פעם לא עוברים אותו",
  play: "מוסיף את האיברים אחד אחרי השני",
  initial: { a: 1, q: 0.5, n: 4, t: 0 },
  draw(s) {
    const converges = Math.abs(s.q) < 1;
    const filled = s.q > 0 && s.q < 1;
    const S = s.a / (1 - s.q);
    const out: string[] = [];
    const now = partial(s, s.n);
    const name = (v: number) => exactly(v);
    if (filled) {
      const { x, y, side } = SQUARE;
      out.push(rect(x, y, side, side, { color: INK.line, width: 2.5, fill: "#ffffff" }));
      pieces(s.q, s.n, side).forEach((p, i) => {
        out.push(rect(x + p.x, y + p.y, p.w, p.h, { color: "#ffffff", width: 1.5, fill: COLORS[i % 4], opacity: 0.55 }));
        const label = name(term(s, i + 1)).replace("≈ ", "");
        if (p.w > 13 + 8 * label.length && p.h > 22) out.push(text(x + p.x + p.w / 2, y + p.y + p.h / 2, label, { size: Math.min(24, 14 + p.w / 20), bold: true }));
      });
      out.push(rect(x, y, side, side, { color: INK.line, width: 2.5 }));
    } else {
      // jumps on a line: the sum goes back and forth, or runs away
      const { x, y, side } = SQUARE;
      const sums = Array.from({ length: s.n + 1 }, (_, i) => (i ? partial(s, i) : 0));
      const [low, high] = [Math.min(...sums, converges ? S : 0), Math.max(...sums, converges ? S : 0)];
      const p = planeOf(low - (high - low) * 0.08, high + (high - low) * 0.08 || 1, 0, 1, { x, y, w: side, h: side });
      const base = y + side - 26;
      out.push(line([x, base], [x + side, base], { color: INK.soft }));
      for (const v of new Set([0, now])) out.push(line([p.X(v), base - 5], [p.X(v), base + 5]), text(p.X(v), base + 18, v ? (Math.abs(p.X(v) - p.X(0)) < 30 ? "" : name(v).replace("≈ ", "")) : "0", { size: 14 }));
      const rows = Math.max(1, s.n);
      const gap = Math.min(26, (side - 60) / rows);
      for (let i = 1; i <= s.n; i++) out.push(arrow([p.X(sums[i - 1]), base - i * gap], [p.X(sums[i]), base - i * gap], COLORS[(i - 1) % 4], 3));
      if (converges) out.push(line([p.X(S), y], [p.X(S), base], { color: INK.red, dashed: true }), text(p.X(S), y - 8, "S", { size: 17, bold: true, color: INK.red }));
    }
    // the partial sums
    const count = Math.max(8, s.n + 1);
    const ys = Array.from({ length: s.n }, (_, i) => partial(s, i + 1));
    const [low, high] = [Math.min(0, ...ys, converges ? S : 0), Math.max(0, ...ys, converges ? S : 0)];
    const pad = (high - low) * 0.12 || 1;
    const p = planeOf(-0.6, count, low - pad, high + pad, RIGHT);
    out.push(clipped(axes(p), { x: RIGHT.x - 26, y: RIGHT.y - 6, w: RIGHT.w + 34, h: RIGHT.h + 24 }));
    if (converges) out.push(line([RIGHT.x, p.Y(S)], [RIGHT.x + RIGHT.w, p.Y(S)], { color: INK.red, dashed: true, width: 2.5 }), text(RIGHT.x + RIGHT.w - 12, p.Y(S) - 13, "S", { size: 17, bold: true, color: INK.red }));
    ys.forEach((v, i) => out.push(dot([p.X(i + 1), p.Y(v)], COLORS[i % 4], s.n > 16 ? 3.5 : 5)));
    out.push(formula(RIGHT.x + 70, 8, "S_n", INK.line, 18), text(RIGHT.x + RIGHT.w + 4, p.Y(0) - 10, "n", { size: 15, color: INK.soft }), formula(28, 8, `a_1=${tex(s.a)},\\quad q=${tex(s.q)}`, INK.line, 17));
    const cut: P = [SQUARE.x + SQUARE.side * (1 - s.q), SQUARE.y + SQUARE.side * 0.5];
    return {
      svg: out.join(""),
      handles: filled ? [{ id: "q", label: "החיתוך הראשון: משנה את q", x: cut[0], y: cut[1], color: INK.red }] : [],
      facts: [
        { id: "term", label: `האיבר האחרון שנוסף, מספר ${s.n}`, value: name(term(s, s.n)) },
        { id: "sum", label: `סכום ${s.n} האיברים הראשונים`, value: name(now) },
        { id: "all", label: "הסכום האינסופי", value: converges ? name(S) : "לא קיים, כי q לא בין -1 ל-1" },
        ...(converges ? [{ id: "left", label: "כמה חסר עד הסכום האינסופי", value: name(S - now) }] : []),
      ],
      ...(converges ? {} : { hint: Math.abs(s.q) > 1 ? "האיברים גדלים, ולכן הסכומים לא מתקרבים למספר" : "הסכומים קופצים ולא מתקרבים למספר" }),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["a", "q"], "מספרים שלי"),
    { kind: "slider", label: "האיבר הראשון", value: s.a, text: exactly(s.a), min: 0.5, max: 10, step: 0.5, set: (a) => ({ ...s, a }) },
    { kind: "slider", label: "המנה q", value: s.q, text: exactly(s.q), min: -1.25, max: 1.25, step: 0.05, set: (q) => ({ ...s, q: Math.abs(q) < 0.04 ? 0.05 : Math.abs(q - 1) < 0.01 ? 1.05 : Number(q.toFixed(2)) }) },
    { kind: "slider", label: "כמה איברים", value: s.n, text: String(s.n), min: 1, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
  ],
  drag: (s, _, x) => ({ ...s, q: Math.min(0.95, Math.max(0.05, Math.round((1 - (x - SQUARE.x) / SQUARE.side) * 20) / 20)) }),
  start: (s) => ({ ...s, n: s.n >= 12 ? 1 : s.n, t: 0 }),
  step(s, dt) {
    const t = s.t + dt / 0.7;
    if (t < 1) return { state: { ...s, t }, done: false };
    return { state: { ...s, n: Math.min(MOST, s.n + 1), t: 0 }, done: s.n + 1 >= 12 };
  },
};
const tex = (v: number) => {
  for (const d of [1, 2, 3, 4, 5, 6, 7, 8, 9]) { const n = v * d; if (Math.abs(n - Math.round(n)) < 1e-9) { const m = Math.abs(Math.round(n)); return `${n < 0 ? "-" : ""}${m}${d === 1 ? "" : `/${d}`}`; } }
  return String(Number(v.toFixed(3)));
};
