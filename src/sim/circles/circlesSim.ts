import { clipped } from "../plane";
import { cached } from "../surfaces";
import { circle, dot, formula, INK, line, ltr, poly, rect, text, type P } from "../svg";
import type { Sim } from "../types";
import { chain, MOST, order, quality, radius, seriesOf, sums, type Series } from "./series";
import { even, joined, outlines, readGrey, readLines, SIDE, threshold, writeLines, type Line } from "./trace";

/** Any drawing is a closed line in the plane of the complex numbers, and its Fourier series is a sum of circles that turn: c_n·e^{2πi·n·t}. */
type State = {
  /** What was drawn, as in trace.ts. A picture comes instead of it. */
  lines: string; photo: string; dark: number; all: boolean;
  n: number; t: number; go: string; pick: number; pen: boolean;
};

/** The square of the drawing. In it x and y go from −10 to 10. */
const PAD = { x: 8, y: 12, w: 356 };
const MARGIN = 22;
const ROWS = 7;
const TABLE = { x: 384, y: 52, w: 248, row: 19 };
const BARS = { x: 384, y: 226, w: 248, h: 124 };

const heart = writeLines([Array.from({ length: 90 }, (_, i): P => { const a = (-2 * Math.PI * i) / 89; return [16 * Math.sin(a) ** 3, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a))]; })]);

/** The state that shows a picture. Its first level of dark is chosen by the picture itself. */
export const ofPhoto = (photo: string) => ({ photo, lines: "", pen: false, all: false, dark: Math.round(100 * threshold(readGrey(photo)?.grey ?? [])) / 100 });
export const ofLines = (lines: readonly Line[]) => ({ lines: writeLines(lines), photo: "", pen: false });

interface Work { lines: Line[]; bridges: [P, P][]; series: Series }
const works = cached<Work>();
/** From 0…999 with y down to −10…10 with y up. */
const math = ([x, y]: P): P => [(20 * x) / SIDE - 10, 10 - (20 * y) / SIDE];
/** What the drawing depends on. */
const keyOf = (s: State) => (s.photo ? `${s.dark}|${s.all}|${s.photo}` : s.lines);
const workOf = (s: State): Work => works(keyOf(s), () => {
  const found = s.photo ? outlines(s.photo, s.dark) : [];
  const lines = readLines(s.photo ? writeLines(s.all ? found : found.slice(0, 1), 1400) : s.lines);
  if (!lines.length) throw new Error(s.photo ? "לא נמצא קו בתמונה. משנים את המחוון \"מה נחשב כהה\", או בוחרים תמונה עם ניגוד חזק יותר" : "אין עדיין ציור. לוחצים על \"ציור חדש\" ומציירים בעכבר");
  const { path, bridges } = joined(lines);
  return { lines: lines.map((l) => l.map(math)), bridges: bridges.map(([a, b]) => [math(a), math(b)]), series: seriesOf(path.map(math)) };
});
const results = cached<{ path: P[]; far: number; share: number }>();
const resultOf = (s: State, N: number) => results(`${N}|${keyOf(s)}`, () => { const { series } = workOf(s); const path = sums(series, N); return { path, ...quality(series, N, path) }; });

const K = (PAD.w - 2 * MARGIN) / 20;
const at = ([x, y]: P): P => [PAD.x + PAD.w / 2 + K * x, PAD.y + PAD.w / 2 - K * y];
const whole = (s: State) => Math.min(MOST, Math.max(0, Math.floor(s.n)));
const chosen = (s: State) => Math.min(MOST, Math.max(-MOST, Math.round(s.pick)));
const firstRow = (s: State) => Math.min(MOST - ROWS + 1, Math.max(-MOST, chosen(s) - (ROWS - 1) / 2));
const widest = (s: State) => Math.max(8, whole(s), Math.abs(chosen(s)));
const two = (v: number) => { const r = v.toFixed(2); return (Number(r) === 0 ? "0.00" : r).replace("-", "−"); };
const complex = ([re, im]: P) => `${two(re)} ${im <= -0.005 ? "−" : "+"} ${two(Math.abs(im))}i`;
const percent = (v: number) => (v > 0.9995 ? "יותר מ־99.9%" : `${(100 * v).toFixed(1)}%`);

function table(s: State, c: readonly P[]): string {
  const { x, y, w, row } = TABLE;
  const cell = (at: number, line: number, value: string, color: string = INK.line, bold = false) => text(x + at, y + row * (line + 0.5), value, { size: 13, color, bold, anchor: "end" });
  const head = [[28, "n"], [124, "cₙ"], [184, "|cₙ|"], [w - 6, "זווית"]] as const;
  return [
    ...head.map(([a, name]) => cell(a, -1, name, INK.soft)),
    line([x, y], [x + w, y], { color: INK.grid, width: 1.5 }),
    ...Array.from({ length: ROWS }, (_, i) => {
      const n = firstRow(s) + i;
      const v = c[MOST + n];
      const inside = Math.abs(n) <= whole(s);
      const color = n === chosen(s) ? INK.orange : inside ? INK.line : "#adb5bd";
      return [n === chosen(s) ? rect(x, y + row * i + 1, w, row - 2, { color: "none", width: 0, fill: "#ffe8cc" }) : "", ...[String(n).replace("-", "−"), ltr(complex(v)), two(radius(v)), radius(v) < 0.005 ? "–" : `${Math.round((Math.atan2(v[1], v[0]) * 180) / Math.PI)}°`.replace("-", "−")].map((value, k) => cell(head[k][0], i, value, color, n === chosen(s)))].join("");
    }),
  ].join("");
}
function bars(s: State, c: readonly P[]): string {
  const M = widest(s);
  const step = BARS.w / (2 * M + 1);
  const top = Math.max(...c.map(radius)) || 1;
  const floor = BARS.y + BARS.h;
  return [
    text(BARS.x + BARS.w / 2, BARS.y - 14, "הגודל של כל מקדם, |cₙ|", { size: 13, color: INK.soft }),
    ...Array.from({ length: 2 * M + 1 }, (_, i) => { const n = i - M; const h = (BARS.h * radius(c[MOST + n])) / top; return rect(BARS.x + i * step + step * 0.1, floor - h, step * 0.8, h, { color: "none", width: 0, fill: n === chosen(s) ? INK.orange : Math.abs(n) <= whole(s) ? INK.blue : "#ced4da" }); }),
    line([BARS.x, floor], [BARS.x + BARS.w, floor], { color: INK.soft, width: 1.5 }),
    ...[-M, 0, M].map((n) => text(BARS.x + (n + M + 0.5) * step, floor + 11, String(n).replace("-", "−"), { size: 12, color: INK.soft })),
  ].join("");
}

const finished = (s: State): State => ({ ...s, pen: false, lines: s.lines || heart });
/** A place in the square of the drawing as 0…999. */
const inPad = (v: number, from: number) => Math.round(Math.min(SIDE, Math.max(0, ((v - from - MARGIN) * SIDE) / (PAD.w - 2 * MARGIN))));

export const circles: Sim<State> = {
  id: "circles",
  title: "ציור מעיגולים (טור פורייה)",
  about: "כל ציור הוא סכום של עיגולים שמסתובבים. ככל שמוסיפים עיגולים, הסכום מתקרב לציור",
  play: "העיגולים מציירים את הסכום, או נוספים אחד אחרי השני",
  initial: { lines: heart, photo: "", dark: 0.5, all: false, n: 4, t: 0.3, go: "trace", pick: 1, pen: false },
  draw(s) {
    const frame = rect(PAD.x, PAD.y, PAD.w, PAD.w, { color: INK.grid, width: 1.5 });
    if (s.pen && !s.lines) return { svg: frame, handles: [], facts: [], hint: "מציירים בעכבר בתוך הריבוע. אפשר כמה קווים, והם מחוברים לקו אחד." };
    const { lines, bridges, series } = workOf(s);
    const drawn = [...lines.map((l) => poly(l.map(at), { color: "#ced4da", width: 5 })), ...bridges.map(([a, b]) => line(at(a), at(b), { color: "#ced4da", width: 1.5, dashed: true }))];
    if (s.pen) return { svg: frame + drawn.join(""), handles: [], facts: [], hint: "אפשר להוסיף עוד קווים. כשמסיימים לוחצים על \"סיימתי לצייר\"." };
    const N = whole(s);
    const { path, far, share } = resultOf(s, N);
    const all = [...path, path[0]].map(at);
    const upTo = s.go === "trace" ? Math.round(s.t * path.length) : path.length;
    const tips = chain(series, N, s.t);
    const names = order(N);
    return {
      svg: [
        frame,
        clipped([
        line(at([-10.5, 0]), at([10.5, 0]), { color: INK.grid, width: 1.2 }), line(at([0, -10.5]), at([0, 10.5]), { color: INK.grid, width: 1.2 }),
        ...drawn,
        upTo < path.length ? poly(all, { color: "#ffa8a8", width: 1.6 }) : "",
        upTo > 0 ? poly(all.slice(0, upTo + 1), { color: INK.red, width: 2.8 }) : "",
        ...names.slice(1).map((n, i) => {
          const r = K * radius(series.c[MOST + n]);
          const mine = n === chosen(s);
          return (r > 0.6 || mine ? circle(at(tips[i]), r, { color: mine ? INK.orange : "#74c0fc", width: mine ? 2.4 : 1 }) : "") + line(at(tips[i]), at(tips[i + 1]), { color: mine ? INK.orange : INK.blue, width: mine ? 2.6 : 1.3 });
        }),
        dot(at(tips[0]), INK.soft, 3), dot(at(tips[tips.length - 1]), INK.red, 5)].join(""), { ...PAD, h: PAD.w }),
        formula(TABLE.x, 4, "S_N(t)=\\sum_{n=-N}^{N}c_n\\,e^{2\\pi i n t}", INK.line, 13),
        text(630, 20, ltr(`N = ${N}`), { size: 16, bold: true, anchor: "end" }),
        table(s, series.c), bars(s, series.c),
      ].join(""),
      handles: [],
      facts: [
        { id: "far", label: "המרחק הגדול ביותר מהציור, מתוך הגודל שלו", value: `${(5 * far).toFixed(1)}%` },
        { id: "share", label: "החלק מהציור שכבר בסכום (פרסבל)", value: percent(share) },
      ],
    };
  },
  controls: (s) => [
    ...(s.pen ? [{ kind: "button" as const, label: "סיימתי לצייר", apply: () => finished(s) }] : [{ kind: "button" as const, label: "ציור חדש", apply: () => ({ ...s, lines: "", photo: "", pen: true }) }]),
    { kind: "picture", label: "בחר תמונה", set: (photo) => ({ ...s, ...ofPhoto(photo) }) },
    ...(s.photo ? [
      { kind: "slider" as const, label: "מה נחשב כהה", value: s.dark, text: `${Math.round(100 * s.dark)}%`, min: 0.02, max: 0.98, step: 0.01, set: (dark: number) => ({ ...s, dark }) },
      { kind: "check" as const, label: "כל הקווים, מחוברים לקו אחד", value: s.all, set: (all: boolean) => ({ ...s, all }) },
    ] : []),
    { kind: "slider", label: "כמה איברים: N", value: whole(s), text: String(whole(s)), min: 0, max: MOST, step: 1, set: (n) => ({ ...s, n }) },
    { kind: "slider", label: "המקום על הקו: t", value: s.t, text: s.t.toFixed(2), min: 0, max: 1, step: 0.005, set: (t) => ({ ...s, t, go: "trace" }) },
    { kind: "slider", label: "האיבר המסומן: n", value: chosen(s), text: String(chosen(s)), min: -Math.max(1, whole(s)), max: Math.max(1, whole(s)), step: 1, set: (pick) => ({ ...s, pick }) },
    { kind: "tools", label: "מה ההפעלה עושה", value: s.go, options: [["trace", "העיגולים מציירים"], ["grow", "מוסיפים עיגולים"]], set: (go) => ({ ...s, go }) },
  ],
  drag: (s) => s,
  pen: {
    on: (s) => s.pen,
    add(s, points) {
      const inside = points.map(([x, y]): P => [inPad(x, PAD.x), inPad(y, PAD.y)]);
      const l = inside.filter((p, i) => !i || String(p) !== String(inside[i - 1]));
      if (l.length < 2) return s;
      const drawn = (l.length > 250 ? [...even(l, 250), l[l.length - 1]] : l).map(([x, y]) => `${Math.round(x)},${Math.round(y)}`).join(" ");
      return { ...s, lines: s.lines ? `${s.lines}|${drawn}` : drawn };
    },
  },
  press(s, x, y) {
    if (s.pen) return null;
    const row = Math.floor((y - TABLE.y) / TABLE.row);
    if (x >= TABLE.x && row >= 0 && row < ROWS) return { ...s, pick: firstRow(s) + row };
    const M = widest(s);
    const bar = Math.floor(((x - BARS.x) * (2 * M + 1)) / BARS.w) - M;
    return y >= BARS.y - 4 && y <= BARS.y + BARS.h + 16 && Math.abs(bar) <= M ? { ...s, pick: bar } : null;
  },
  start: (s) => (s.pen ? finished(s) : s.go === "grow" ? (s.n >= MOST ? { ...s, n: 0 } : s) : s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    if (s.go === "grow") {
      // slower at the beginning, where every circle changes the picture
      const n = s.n + dt * (1.4 + s.n / 7);
      return n >= MOST ? { state: { ...s, n: MOST }, done: true } : { state: { ...s, n }, done: false };
    }
    const t = s.t + dt / 12;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
