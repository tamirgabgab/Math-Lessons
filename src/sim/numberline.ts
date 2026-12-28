import { asText, combine, contains, frameOf, knobs, LIMIT, moveKnob, switchKnob, writeIntervals, writeSet, type Mode, type Piece, type Row } from "../numberline/ranges";
import { latexToSvg } from "../math/latexToSvg";
import { niceStep } from "./plane";
import { circle, formula, INK, line, rect, text } from "./svg";
import type { Sim } from "./types";

/** `rows` is JSON of Row[]. `scan` is where the line of the play button has got to; `scanning` says if it's there. */
type State = { rows: string; v: string; mode: string; left: number; right: number; scan: number; scanning: boolean };

const [L, R] = [176, 598];
const COLORS = [INK.blue, INK.red, INK.orange, INK.purple, "#0c8599"];

const FIRST: Row[] = [
  { name: "x^2-4\\le 0", pieces: [{ from: { value: -2, tex: "-2", closed: true }, to: { value: 2, tex: "2", closed: true } }] },
  { name: "x>-1", pieces: [{ from: { value: -1, tex: "-1", closed: false }, to: null }] },
];
const read = (s: State): Row[] => {
  try {
    return JSON.parse(s.rows) as Row[];
  } catch {
    return FIRST;
  }
};
const X = (s: State, x: number) => L + ((x - s.left) / (s.right - s.left)) * (R - L);
/** Few rows stand in the middle of the picture, with more room between them. */
const gapOf = (rows: readonly Row[]) => Math.min(64, 256 / Math.max(1, rows.length));
const axisOf = (rows: readonly Row[]) => Math.min(306, (336 + gapOf(rows) * rows.length) / 2);
const height = (rows: readonly Row[], i: number) => axisOf(rows) - gapOf(rows) * (rows.length - i);
const modeOf = (s: State): Mode => (s.mode === "or" || s.mode === "none" ? s.mode : "and");
export const numberlineState = (rows: readonly Row[], v: string, mode: Mode): State => ({ rows: JSON.stringify(rows), v, mode, ...frameOf(rows), scan: 0, scanning: false });

/** A formula that never gets wider than its place. */
function fitted(x: number, y: number, latex: string, color: string, room: number, size = 17, centre = false) {
  const full = latexToSvg(latex, { fontSize: size, color });
  const s = full.width > room ? Math.max(9, (size * room) / full.width) : size;
  const k = s / size;
  return formula(x - (centre ? (full.width * k) / 2 : 0), y - (full.height * k) / 2, latex, color, s);
}

export const numberline: Sim<State> = {
  id: "numberline",
  title: "ציר מספרים",
  about: "תחומים זה מעל זה, והחיתוך או האיחוד שלהם. קצה אפשר לגרור, ולחיצה על עיגול הופכת אותו ממלא לריק",
  play: "עובר על הציר משמאל לימין ומסמן איפה התנאים מתקיימים",
  initial: numberlineState(FIRST, "x", "and"),
  draw(s, shown) {
    const rows = read(s);
    const mode = modeOf(s);
    const AXIS = axisOf(rows);
    const HIGH = AXIS - gapOf(rows) * rows.length;
    const result = combine(rows, mode);
    const visible = mode !== "none" && (shown("set") || shown("intervals"));
    const until = visible ? s.right : s.scanning ? s.scan : null;
    const span = (p: Piece): [number, number] => [p.from ? X(s, p.from.value) : L - 8, p.to ? X(s, p.to.value) : R + 8];
    const out: string[] = [];
    if (until !== null && mode !== "none") {
      for (const p of result) {
        const [a, b] = span(p);
        const end = Math.min(b, visible ? b : X(s, until));
        if (end < a) continue;
        if (end > a) out.push(rect(a, HIGH - 24, end - a, AXIS - HIGH + 24, { color: "none", fill: INK.green, opacity: 0.13 }));
      }
    }
    out.push(line([L - 14, AXIS], [R + 14, AXIS], { color: INK.line, width: 2 }), line([R + 14, AXIS], [R + 6, AXIS - 5], { width: 2 }), line([R + 14, AXIS], [R + 6, AXIS + 5], { width: 2 }), fitted(R + 20, AXIS + 14, s.v, INK.line, 20));
    const marks = rows.flatMap(knobs).filter((k, i, all) => k.value >= s.left && k.value <= s.right && all.findIndex((o) => Math.abs(o.value - k.value) < 1e-9) === i);
    const step = niceStep(s.right - s.left, 14);
    for (let k = Math.ceil(s.left / step); k * step <= s.right + 1e-9; k++) {
      const x = X(s, k * step);
      out.push(line([x, AXIS - 4], [x, AXIS + 4], { color: INK.soft, width: 1.4 }));
      if (marks.every((m) => Math.abs(X(s, m.value) - x) > 22)) out.push(text(x, AXIS + 18, String(Number((k * step).toPrecision(8))).replace("-", "−"), { size: 13, color: INK.soft }));
    }
    rows.forEach((row, i) => {
      const y = height(rows, i);
      const color = COLORS[i % COLORS.length];
      out.push(fitted(10, y, row.name, color, L - 40), line([L - 8, y], [R + 8, y], { color: INK.grid, width: 1.4 }));
      if (!row.pieces.length) out.push(text((L + R) / 2, y, "אין פתרון", { size: 14, color }));
      for (const p of row.pieces) {
        const [a, b] = span(p);
        out.push(line([a, y], [b, y], { color, width: 4.5 }));
        // an arrow where it goes on
        if (!p.from) out.push(line([a, y], [a + 9, y - 6], { color, width: 3 }), line([a, y], [a + 9, y + 6], { color, width: 3 }));
        if (!p.to) out.push(line([b, y], [b - 9, y - 6], { color, width: 3 }), line([b, y], [b - 9, y + 6], { color, width: 3 }));
      }
      for (const k of knobs(row)) {
        const x = X(s, k.value);
        out.push(line([x, y + 8], [x, AXIS], { color, dashed: true, width: 1.4 }), circle([x, y], 6.5, { color, fill: k.closed ? color : "#ffffff", width: 2.6 }));
      }
    });
    // numbers that are close to each other go to two lines
    let before = -Infinity;
    let low = false;
    for (const m of [...marks].sort((a, b) => a.value - b.value)) {
      const x = X(s, m.value);
      low = x - before < 30 ? !low : false;
      before = x;
      out.push(fitted(x, AXIS + (low ? 42 : 20), m.tex, INK.line, 46, 16, true));
    }
    if (until !== null && mode !== "none") {
      for (const p of result) {
        const [a, b] = span(p);
        const end = visible ? b : Math.min(b, X(s, until));
        if (end < a) continue;
        if (end > a) out.push(line([a, AXIS], [end, AXIS], { color: INK.green, width: 6 }));
        for (const e of [p.from, p.to]) if (e && (visible || e.value <= until)) out.push(circle([X(s, e.value), AXIS], 6.5, { color: INK.green, fill: e.closed ? INK.green : "#ffffff", width: 2.6 }));
      }
    }
    if (s.scanning) {
      const x = X(s, s.scan);
      out.push(line([x, HIGH - 24], [x, AXIS + 8], { color: INK.line, width: 1.8, dashed: true }));
      rows.forEach((row, i) => out.push(text(x, height(rows, i) - 17, contains(row.pieces, s.scan) ? "✓" : "✗", { size: 17, bold: true, color: contains(row.pieces, s.scan) ? INK.green : INK.red })));
    }
    return {
      svg: out.join(""),
      handles: rows.flatMap((row, i) =>
        knobs(row).map((k, j) => ({ id: `${i}:${j}`, label: `קצה ${asText(k.tex)} בשורה ${i + 1}`, x: X(s, k.value), y: height(rows, i), color: COLORS[i % COLORS.length], hollow: !k.closed })),
      ).filter((h) => h.x >= L - 10 && h.x <= R + 10),
      facts: mode === "none" ? [] : [
        { id: "set", label: mode === "and" ? "החיתוך" : "האיחוד", value: asText(writeSet(result, s.v)) },
        { id: "intervals", label: "כקטעים", value: asText(writeIntervals(result)) },
      ],
    };
  },
  controls: (s) => {
    const rows = read(s);
    const change = (next: Row[]): State => ({ ...s, rows: JSON.stringify(next), scanning: false });
    return [
      { kind: "choice", label: "מסמנים", value: modeOf(s), options: [["and", "חיתוך (וגם)"], ["or", "איחוד (או)"], ["none", "רק את התחומים"]], set: (mode) => ({ ...s, mode, scanning: false }) },
      ...(rows.length < LIMIT ? [{ kind: "button" as const, label: "הוסף תחום", apply: () => change([...rows, { name: `${s.v}\\ge 0`, pieces: [{ from: { value: 0, tex: "0", closed: true }, to: null }] }]) }] : []),
      ...(rows.length > 1 ? [{ kind: "button" as const, label: "מחק את התחתון", apply: () => change(rows.slice(0, -1)) }] : []),
    ];
  },
  drag(s, handle, px) {
    const [i, j] = handle.split(":").map(Number);
    const rows = read(s);
    const x = Math.min(s.right, Math.max(s.left, s.left + ((px - L) / (R - L)) * (s.right - s.left)));
    return { ...s, scanning: false, rows: JSON.stringify(rows.map((row, k) => (k === i ? moveKnob(row, j, x, niceStep(s.right - s.left, 40), s.v) : row))) };
  },
  tapDoes: "מחליף בין עיגול מלא לריק",
  tap(s, handle) {
    const [i, j] = handle.split(":").map(Number);
    return { ...s, scanning: false, rows: JSON.stringify(read(s).map((row, k) => (k === i ? switchKnob(row, j, s.v) : row))) };
  },
  start: (s) => (s.scanning && s.scan < s.right - 1e-9 ? s : { ...s, scanning: true, scan: s.left }),
  step(s, dt) {
    const scan = s.scan + ((s.right - s.left) / 9) * dt;
    return scan >= s.right ? { state: { ...s, scan: s.right }, done: true } : { state: { ...s, scan }, done: false };
  },
};
