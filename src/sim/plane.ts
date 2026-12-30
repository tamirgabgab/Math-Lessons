import { derive, evaluate, toNotebook, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { decimal, nice } from "../draw/nice";
import { INK, line, path, text, type P } from "./svg";

export type Fn = (x: number) => number;

/** x^12 and e^(-nx): in LaTeX only one sign goes up without braces. */
function powers(s: string): string {
  const out = s.replace(/\^(-?\d+(?:\.\d+)?|-[a-zA-Z])/g, "^{$1}");
  const at = out.indexOf("^(");
  if (at < 0) return out;
  let depth = 0;
  for (let i = at + 1; i < out.length; i++) {
    depth += out[i] === "(" ? 1 : out[i] === ")" ? -1 : 0;
    if (!depth) return `${out.slice(0, at)}^{${powers(out.slice(at + 2, i))}}${powers(out.slice(i + 1))}`;
  }
  return out;
}
/** A formula that was typed by hand in a small field: cos θ is \cos\theta. */
export const typed = (raw: string) => powers(raw).replace(/(?<![\\a-zA-Z])(arctan|arcsin|arccos|sinh|cosh|sin|cos|tan|ln)(?![a-z])/g, "\\$1 ").replace(/θ/g, "\\theta ").replace(/π/g, "\\pi ");

export interface Compiled {
  f: Fn;
  df: Fn;
  expr: Expr;
  dexpr: Expr;
  v: string;
  /** f(x) = … as it is written by hand. */
  latex: string;
}

const compiled = new Map<string, Compiled>();
/** Reads the function a simulation was given. Throws a message in Hebrew when it can't be used. */
export function compile(latex: string): Compiled {
  let c = compiled.get(latex);
  if (!c) {
    const { expr, v, parameters, name } = readFunction(latex);
    if (parameters.length) throw new Error(`יש בפונקציה פרמטר ${parameters[0]}. צריך להציב בו מספר`);
    const d = derive(expr, v);
    c = {
      expr,
      dexpr: d,
      v,
      f: (x) => evaluate(expr, { [v]: x }),
      df: (x) => evaluate(d, { [v]: x }),
      latex: `${/^[a-z]$/.test(name) && name !== "y" ? name : "f"}(${v})=${toNotebook(expr)}`,
    };
    compiled.set(latex, c);
  }
  return c;
}

/** The slope at x, or null where there is no derivative (a corner, a jump, a vertical tangent). */
export function slopeAt({ f, df }: Compiled, x: number): number | null {
  const e = 1e-6;
  const [left, right] = [(f(x) - f(x - e)) / e, (f(x + e) - f(x)) / e];
  if (!Number.isFinite(left) || !Number.isFinite(right) || Math.abs(left - right) > 1e-3 * (1 + Math.abs(left))) return null;
  const d = df(x);
  return Number.isFinite(d) && Math.abs(d - (left + right) / 2) < 1e-2 * (1 + Math.abs(d)) ? d : (left + right) / 2;
}

export interface Box { x: number; y: number; w: number; h: number }
const BOX: Box = { x: 24, y: 14, w: 592, h: 346 };

export interface Plane {
  box: Box;
  left: number;
  right: number;
  bottom: number;
  top: number;
  X: Fn;
  Y: Fn;
  /** From the picture back to the axis. */
  toX: Fn;
  step: number;
}

/** 1, 2 or 5 times a power of ten, about `count` marks along the axis. */
export function niceStep(range: number, count = 8): number {
  const raw = range / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  return p * ([1, 2, 5].find((k) => k * p >= raw * 0.999) ?? 10);
}

/** Axes with the given ends. */
export const planeOf = (left: number, right: number, bottom: number, top: number, box: Box = BOX): Plane => ({
  box, left, right, bottom, top,
  X: (x) => box.x + ((x - left) / (right - left)) * box.w,
  Y: (y) => box.y + ((top - y) / (top - bottom)) * box.h,
  toX: (px) => left + ((px - box.x) / box.w) * (right - left),
  step: niceStep(right - left),
});
/** From the picture back to the y axis. */
export const toY = (p: Plane, py: number) => p.top - ((py - p.box.y) / p.box.h) * (p.top - p.bottom);

/** Axes that show f between left and right. A function that runs off to infinity doesn't flatten the rest. */
export function plane(f: Fn, left: number, right: number, box: Box = BOX): Plane {
  const ys = Array.from({ length: 201 }, (_, i) => f(left + ((right - left) * i) / 200)).filter(Number.isFinite).sort((a, b) => a - b);
  const q = (t: number) => ys[Math.round((ys.length - 1) * t)] ?? 0;
  // keep everything, unless a few values are far from all the others
  const middle = q(0.9) - q(0.1);
  const far = q(1) - q(0) > 6 * middle && middle > 0;
  let [low, high] = [Math.min(0, far ? q(0.04) : q(0)), Math.max(0, far ? q(0.96) : q(1))];
  if (high - low < 1e-9) [low, high] = [low - 1, high + 1];
  const pad = (high - low) * 0.1;
  return planeOf(left, right, low - pad, high + pad, box);
}

export const clipped = (svg: string, box: Box = BOX) => `<svg x="${box.x}" y="${box.y}" width="${box.w}" height="${box.h}" viewBox="${box.x} ${box.y} ${box.w} ${box.h}">${svg}</svg>`;

/** `rows`: about how many marks the y axis has. */
export function axes(p: Plane, rows = Math.max(2, Math.round(p.box.h / 58))): string {
  const { box } = p;
  const [x0, y0] = [Math.min(box.x + box.w, Math.max(box.x, p.X(0))), Math.min(box.y + box.h, Math.max(box.y, p.Y(0)))];
  const out: string[] = [];
  const marks = (from: number, to: number, step: number) => {
    const list: number[] = [];
    for (let k = Math.ceil(from / step); k * step <= to; k++) if (k !== 0) list.push(Number((k * step).toPrecision(10)));
    return list;
  };
  for (const x of marks(p.left, p.right, p.step)) out.push(line([p.X(x), box.y], [p.X(x), box.y + box.h], { color: INK.grid, width: 1 }), text(p.X(x), Math.min(y0 + 14, box.y + box.h + 8), decimal(x).text, { size: 13, color: INK.soft }));
  for (const y of marks(p.bottom, p.top, niceStep(p.top - p.bottom, rows))) out.push(line([box.x, p.Y(y)], [box.x + box.w, p.Y(y)], { color: INK.grid, width: 1 }), text(x0 + (x0 > 60 ? -7 : 8), p.Y(y), decimal(y).text, { size: 13, color: INK.soft, anchor: x0 > 60 ? "end" : "start" }));
  // lines first, so that the numbers stay on top of the grid
  out.sort((a, b) => Number(a.startsWith("<text")) - Number(b.startsWith("<text")));
  const grid = out.filter((s) => !s.startsWith("<text"));
  return [...grid, line([box.x, y0], [box.x + box.w, y0], { color: INK.soft, width: 1.5 }), line([x0, box.y], [x0, box.y + box.h], { color: INK.soft, width: 1.5 }), ...out.filter((s) => s.startsWith("<text"))].join("");
}

/** A jump between two points of the graph: where it is, from both sides. null when f is only steep there. */
function jump(f: Fn, lo: number, hi: number): [number, number] | null {
  const whole = Math.abs(f(hi) - f(lo));
  for (let k = 0; k < 40; k++) {
    const m = (lo + hi) / 2;
    const y = f(m);
    if (!Number.isFinite(y)) return [lo, hi];
    if (Math.abs(y - f(lo)) > Math.abs(f(hi) - y)) hi = m; else lo = m;
  }
  return Math.abs(f(hi) - f(lo)) > whole / 4 ? [lo, hi] : null;
}

/** The graph of f, broken where it isn't defined or jumps. `joined`: a jump is drawn as a wall, as for a density. */
export function curve(f: Fn, p: Plane, color: string = INK.blue, from = p.left, to = p.right, joined = false): string {
  const tall = (p.top - p.bottom) * 1.5;
  let d = "";
  let pen = false;
  let prev = NaN;
  let before = from;
  const add = (x: number, y: number) => {
    d += `${pen ? "L" : "M"}${p.X(x).toFixed(1)} ${Math.min(2000, Math.max(-2000, p.Y(y))).toFixed(1)}`;
    pen = true;
  };
  for (let i = 0; i <= 480; i++) {
    const x = from + ((to - from) * i) / 480;
    const y = f(x);
    if (!Number.isFinite(y) || Math.abs(y - prev) > tall) pen = false;
    else if (pen && !joined && Math.abs(y - prev) > tall / 40) {
      const at = jump(f, before, x);
      if (at) { add(at[0], f(at[0])); pen = false; add(at[1], f(at[1])); }
    }
    if (Number.isFinite(y)) add(x, y);
    prev = y;
    before = x;
  }
  return d ? path(d, { color, width: 3 }) : "";
}

/** The straight line through a point, across the whole picture. */
export function throughPoint([x, y]: P, slope: number, p: Plane, color: string, dashed = false): string {
  return line([p.X(p.left), p.Y(y + slope * (p.left - x))], [p.X(p.right), p.Y(y + slope * (p.right - x))], { color, width: 2.5, dashed });
}

/** Dragging stops at round values: 1.4 and not 1.37219. */
export const snap = (x: number, p: Plane) => Number((Math.round(x / (p.step / 10)) * (p.step / 10)).toPrecision(10));

/** "= 2" or "≈ 1.333". Exact fractions are kept for values that really are exact. */
export const rounded = (v: number, digits = 3) => {
  const r = Number(v.toFixed(digits));
  return `${Math.abs(r - v) < 1e-9 ? "" : "≈ "}${Object.is(r, -0) ? 0 : r}`;
};
/** Like `rounded`, without the ≈. */
export const plain = (v: number, digits = 3) => rounded(v, digits).replace("≈ ", "");

/** Like rounded(), but values such as 8/3, √2 or 2π are written exactly. */
export const exactly = (v: number, digits = 3) => {
  if (Math.abs(v) < 1e-5) return rounded(v, digits);
  const n = nice(v);
  return n.exact ? n.text : rounded(v, digits);
};
