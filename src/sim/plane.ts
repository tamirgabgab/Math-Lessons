import { derive, evaluate, toNotebook, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { decimal } from "../draw/nice";
import { INK, line, path, text, type P } from "./svg";

export type Fn = (x: number) => number;

export interface Compiled {
  f: Fn;
  df: Fn;
  expr: Expr;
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

const BOX = { x: 24, y: 14, w: 592, h: 346 };

export interface Plane {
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

/** Axes that show f between left and right. A function that runs off to infinity doesn't flatten the rest. */
export function plane(f: Fn, left: number, right: number): Plane {
  const ys = Array.from({ length: 201 }, (_, i) => f(left + ((right - left) * i) / 200)).filter(Number.isFinite).sort((a, b) => a - b);
  const q = (t: number) => ys[Math.round((ys.length - 1) * t)] ?? 0;
  // keep everything, unless a few values are far from all the others
  const middle = q(0.9) - q(0.1);
  const far = q(1) - q(0) > 6 * middle && middle > 0;
  let [low, high] = [Math.min(0, far ? q(0.04) : q(0)), Math.max(0, far ? q(0.96) : q(1))];
  if (high - low < 1e-9) [low, high] = [low - 1, high + 1];
  const pad = (high - low) * 0.1;
  const [bottom, top] = [low - pad, high + pad];
  return {
    left, right, bottom, top,
    X: (x) => BOX.x + ((x - left) / (right - left)) * BOX.w,
    Y: (y) => BOX.y + ((top - y) / (top - bottom)) * BOX.h,
    toX: (px) => left + ((px - BOX.x) / BOX.w) * (right - left),
    step: niceStep(right - left),
  };
}

export const clipped = (svg: string) => `<svg x="${BOX.x}" y="${BOX.y}" width="${BOX.w}" height="${BOX.h}" viewBox="${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}">${svg}</svg>`;

export function axes(p: Plane): string {
  const [x0, y0] = [Math.min(BOX.x + BOX.w, Math.max(BOX.x, p.X(0))), p.Y(0)];
  const out: string[] = [];
  const marks = (from: number, to: number, step: number) => {
    const list: number[] = [];
    for (let k = Math.ceil(from / step); k * step <= to; k++) if (k !== 0) list.push(Number((k * step).toPrecision(10)));
    return list;
  };
  for (const x of marks(p.left, p.right, p.step)) out.push(line([p.X(x), BOX.y], [p.X(x), BOX.y + BOX.h], { color: INK.grid, width: 1 }), text(p.X(x), Math.min(y0 + 14, BOX.y + BOX.h + 8), decimal(x).text, { size: 13, color: INK.soft }));
  for (const y of marks(p.bottom, p.top, niceStep(p.top - p.bottom, 6))) out.push(line([BOX.x, p.Y(y)], [BOX.x + BOX.w, p.Y(y)], { color: INK.grid, width: 1 }), text(x0 + (x0 > 60 ? -7 : 8), p.Y(y), decimal(y).text, { size: 13, color: INK.soft, anchor: x0 > 60 ? "end" : "start" }));
  // lines first, so that the numbers stay on top of the grid
  out.sort((a, b) => Number(a.startsWith("<text")) - Number(b.startsWith("<text")));
  const grid = out.filter((s) => !s.startsWith("<text"));
  return [...grid, line([BOX.x, y0], [BOX.x + BOX.w, y0], { color: INK.soft, width: 1.5 }), line([x0, BOX.y], [x0, BOX.y + BOX.h], { color: INK.soft, width: 1.5 }), ...out.filter((s) => s.startsWith("<text"))].join("");
}

/** The graph of f, broken where it isn't defined or jumps. */
export function curve(f: Fn, p: Plane, color: string = INK.blue, from = p.left, to = p.right): string {
  const tall = (p.top - p.bottom) * 1.5;
  let d = "";
  let pen = false;
  let prev = NaN;
  for (let i = 0; i <= 480; i++) {
    const x = from + ((to - from) * i) / 480;
    const y = f(x);
    if (!Number.isFinite(y) || Math.abs(y - prev) > tall) pen = false;
    if (Number.isFinite(y)) {
      d += `${pen ? "L" : "M"}${p.X(x).toFixed(1)} ${Math.min(2000, Math.max(-2000, p.Y(y))).toFixed(1)}`;
      pen = true;
    }
    prev = y;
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
