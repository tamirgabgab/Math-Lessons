import { pickExample, type Example } from "./examples";
import { formula, INK, line, rect, text } from "./svg";
import type { Sim } from "./types";

/** The sum of an arithmetic progression: two equal staircases make a rectangle. */
type State = { a: number; d: number; n: number; t: number };
const AREA = { x: 40, y: 46, w: 560, h: 296 };
const EXAMPLES: Example<State>[] = [
  { title: "1 + 2 + … + n", state: { a: 1, d: 1, n: 6 } },
  { title: "3 + 5 + 7 + …", state: { a: 3, d: 2, n: 5 } },
  { title: "סדרה יורדת", state: { a: 12, d: -2, n: 6 } },
  { title: "סדרה קבועה", state: { a: 4, d: 0, n: 5 } },
];
const num = (v: number) => String(Number(v.toFixed(2)));
const last = (s: State) => s.a + (s.n - 1) * s.d;
/** A bar has a height, so the last term has to be positive. */
const kept = (s: State): State => (last(s) > 0 ? s : { ...s, n: Math.max(1, Math.ceil(s.a / -s.d)) });

export const stairs: Sim<State> = {
  id: "stairs",
  title: "סכום חשבוני כמדרגות",
  about: "שתי מדרגות זהות משלימות מלבן: n עמודות, וכל עמודה בגובה האיבר הראשון ועוד האחרון",
  play: "מביא את העותק ההפוך של המדרגות ומשלים את המלבן",
  initial: { a: 3, d: 2, n: 5, t: 0 },
  draw(s0) {
    const s = kept(s0);
    const high = s.a + last(s);
    const w = Math.min(64, AREA.w / s.n);
    const u = AREA.h / high;
    const [x0, base] = [AREA.x + (AREA.w - w * s.n) / 2, AREA.y + AREA.h];
    const small = w < 26 || u * Math.min(s.a, last(s)) < 18;
    const own: string[] = [];
    const other: string[] = [];
    for (let i = 0; i < s.n; i++) {
      const [v, back] = [s.a + i * s.d, last(s) - i * s.d];
      const x = x0 + i * w;
      own.push(rect(x, base - v * u, w, v * u, { color: INK.blue, fill: INK.blue, opacity: 0.35 }));
      // the copy is the same staircase, turned by half a turn
      other.push(rect(x, base - high * u, w, back * u, { color: INK.orange, fill: INK.orange, opacity: 0.35 }));
      if (!small) { own.push(text(x + w / 2, base - (v * u) / 2, num(v), { size: 17 })); other.push(text(x + w / 2, base - high * u + (back * u) / 2, num(back), { size: 17 })); }
    }
    const away = (1 - s.t) * (640 - x0 + 10);
    const done = s.t >= 1;
    const mark = (v: number) => base - v * u;
    return {
      svg: [
        line([AREA.x - 14, base], [AREA.x + AREA.w + 14, base], { color: INK.soft }),
        own.join(""),
        s.t > 0 ? `<g transform="translate(${(away).toFixed(1)} 0)">${other.join("")}</g>` : "",
        done ? rect(x0, base - high * u, w * s.n, high * u, { color: INK.red, width: 3 }) : "",
        formula(AREA.x - 14, 10, `a_1=${num(s.a)},\\quad d=${num(s.d)},\\quad n=${s.n}${done ? `,\\qquad 2S_{${s.n}}=${s.n}\\cdot(a_1+a_{${s.n}})` : ""}`, INK.line, 18),
        text(x0 + (w * s.n) / 2, base + 20, `n = ${s.n}`, { size: 16, color: INK.soft }),
      ].join(""),
      handles: [
        { id: "a", label: "האיבר הראשון", x: x0 + w / 2, y: mark(s.a), color: INK.red },
        ...(s.n > 1 ? [{ id: "d", label: "האיבר האחרון: משנה את ההפרש", x: x0 + (s.n - 0.5) * w, y: mark(last(s)), color: INK.purple }] : []),
      ],
      facts: [
        { id: "last", label: "האיבר האחרון", value: num(last(s)) },
        { id: "high", label: "הראשון ועוד האחרון: גובה המלבן", value: num(high) },
        { id: "area", label: "שטח המלבן: פעמיים הסכום", value: num(s.n * high) },
        { id: "sum", label: "הסכום", value: num((s.n * high) / 2) },
      ],
      ...(s.n < s0.n ? { hint: `האיברים שאחרי המקום ה-${s.n} אינם חיוביים, ולכן אין להם עמודה` } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["a", "d"], "מספרים שלי"),
    { kind: "slider", label: "האיבר הראשון", value: s.a, text: num(s.a), min: 0.5, max: 20, step: 0.5, set: (a) => ({ ...s, a }) },
    { kind: "slider", label: "ההפרש", value: s.d, text: num(s.d), min: -4, max: 5, step: 0.5, set: (d) => ({ ...s, d }) },
    { kind: "slider", label: "כמה איברים", value: s.n, text: String(s.n), min: 1, max: 20, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "check", label: "הצג את העותק ההפוך", value: s.t >= 1, set: (on) => ({ ...s, t: on ? 1 : 0 }) },
  ],
  drag(s0, id, _, y) {
    const s = kept(s0);
    const v = Math.max(0.5, Math.round((((AREA.y + AREA.h - y) / AREA.h) * (s.a + last(s))) * 2) / 2);
    if (id === "a") return { ...s, a: Math.min(20, v) };
    return { ...s, d: Math.min(5, Math.max(-4, Math.round(((v - s.a) / (s.n - 1)) * 2) / 2)) };
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step: (s, dt) => (s.t + dt / 2.2 >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t: s.t + dt / 2.2 }, done: false }),
};
