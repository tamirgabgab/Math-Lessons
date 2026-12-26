import { nice, need } from "../draw/nice";
import { latexToSvg } from "../math/latexToSvg";
import { compile, curve, niceStep, planeOf, type Plane } from "../sim/plane";
import { formula, INK, line, rect, text } from "../sim/svg";

/** Empty axes as they were typed, so that the tool can open them again. */
export interface AxesConfig {
  left: string;
  right: string;
  bottom: string;
  top: string;
  /** The distance between marks. Empty: chosen by the range. */
  stepX: string;
  stepY: string;
  grid: boolean;
  numbers: boolean;
  /** The same length for 1 on both axes. */
  equal: boolean;
  /** What stays covered until it is asked for. */
  functions: string[];
}
export const FIRST: AxesConfig = { left: "-6", right: "6", bottom: "-5", top: "5", stepX: "1", stepY: "1", grid: true, numbers: true, equal: true, functions: [""] };
export const COLORS = [INK.blue, INK.red, INK.green];
export const MOST = COLORS.length;

const WIDTH = 600;
const PAD = 26;
/** More marks than this can't be read. */
const MANY = 60;

export interface Axes {
  plane: Plane;
  width: number;
  height: number;
  stepX: number;
  stepY: number;
  config: AxesConfig;
}

/** The functions that were really written. */
export const written = (c: Pick<AxesConfig, "functions">) => c.functions.map((f) => f.trim()).filter(Boolean).slice(0, MOST);

/** Checks what was typed. Throws a message in Hebrew that says what to fix. */
export function readAxes(config: AxesConfig): Axes {
  const [left, right, bottom, top] = [need(config.left, "ציר x, מ-"), need(config.right, "ציר x, עד"), need(config.bottom, "ציר y, מ-"), need(config.top, "ציר y, עד")];
  if (!(left < right)) throw new Error("בציר x הקצה הראשון צריך להיות קטן מהשני");
  if (!(bottom < top)) throw new Error("בציר y הקצה הראשון צריך להיות קטן מהשני");
  const step = (raw: string, name: string, range: number) => {
    if (!raw.trim()) return niceStep(range, 10);
    const v = need(raw, name);
    if (v <= 0) throw new Error(`${name}: צריך מספר חיובי`);
    if (range / v > MANY) throw new Error(`${name}: יוצאות ${Math.floor(range / v)} שנתות, וזה צפוף מדי. אפשר עד ${MANY}`);
    return v;
  };
  const [stepX, stepY] = [step(config.stepX, "שנתות בציר x", right - left), step(config.stepY, "שנתות בציר y", top - bottom)];
  const ratio = (top - bottom) / (right - left);
  const inner = WIDTH - 2 * PAD;
  // very long axes can't keep the same scale and stay on the screen
  const height = config.equal && ratio > 0.2 && ratio < 1.7 ? inner * ratio : inner * 0.72;
  written(config).forEach((f) => compile(f));
  return { plane: planeOf(left, right, bottom, top, { x: PAD, y: PAD, w: inner, h: height }), width: WIDTH, height: height + 2 * PAD, stepX, stepY, config };
}

const marks = (from: number, to: number, step: number) => {
  const out: number[] = [];
  for (let k = Math.ceil(from / step - 1e-9); k * step <= to + 1e-9 * step; k++) out.push(k);
  return out;
};

/** The axes with nothing on them. */
export function axesPicture({ plane: p, width, height, stepX, stepY, config }: Axes) {
  const { x, y, w, h } = p.box;
  const [x0, y0] = [p.X(0), p.Y(0)];
  const [seenX, seenY] = [x0 >= x - 0.5 && x0 <= x + w + 0.5, y0 >= y - 0.5 && y0 <= y + h + 0.5];
  // an axis that is out of the range stands at the edge that is nearer to it
  const [ax, ay] = [Math.min(x + w, Math.max(x, x0)), Math.min(y + h, Math.max(y, y0))];
  const [xs, ys] = [marks(p.left, p.right, stepX), marks(p.bottom, p.top, stepY)];
  const out: string[] = [];
  if (config.grid) {
    for (const k of xs) out.push(line([p.X(k * stepX), y], [p.X(k * stepX), y + h], { color: "#dee2e6", width: 1 }));
    for (const k of ys) out.push(line([x, p.Y(k * stepY)], [x + w, p.Y(k * stepY)], { color: "#dee2e6", width: 1 }));
  } else out.push(rect(x, y, w, h, { color: "none", fill: "none" }));
  out.push(line([x - 10, ay], [x + w + 14, ay], { width: 1.8 }), line([x + w + 14, ay], [x + w + 6, ay - 4.5], { width: 1.8 }), line([x + w + 14, ay], [x + w + 6, ay + 4.5], { width: 1.8 }));
  out.push(line([ax, y + h + 10], [ax, y - 14], { width: 1.8 }), line([ax, y - 14], [ax - 4.5, y - 6], { width: 1.8 }), line([ax, y - 14], [ax + 4.5, y - 6], { width: 1.8 }));
  for (const k of xs) if (k || !seenX) out.push(line([p.X(k * stepX), ay - 4], [p.X(k * stepX), ay + 4], { width: 1.6 }));
  for (const k of ys) if (k || !seenY) out.push(line([ax - 4, p.Y(k * stepY)], [ax + 4, p.Y(k * stepY)], { width: 1.6 }));
  if (config.numbers) {
    const [gapX, gapY] = [(w * stepX) / (p.right - p.left), (h * stepY) / (p.top - p.bottom)];
    const [skipX, skipY] = [Math.ceil(26 / gapX), Math.ceil(18 / gapY)];
    const under = ay + 17 < y + h + PAD - 4 ? 15 : -15;
    for (const k of xs) if ((k || !seenX) && k % skipX === 0) out.push(label(p.X(k * stepX), ay + under, k * stepX, "middle"));
    const side = ax - 30 > 0 ? -9 : 9;
    for (const k of ys) if ((k || !seenY) && k % skipY === 0) out.push(label(ax + side, p.Y(k * stepY), k * stepY, side < 0 ? "end" : "start"));
    if (seenX && seenY) out.push(text(ax - 10, ay + 14, "0", { size: 14, color: INK.line }));
  }
  out.push(text(x + w + 12, ay - 14, "x", { size: 17 }), text(ax + 14, y - 12, "y", { size: 17 }));
  return wrap(out.join(""), width, height);
}

/** A number on an axis. A fraction, a root or a multiple of π is written as a formula. */
function label(x: number, y: number, v: number, anchor: "start" | "middle" | "end"): string {
  const n = nice(v, 4);
  if (/^-?[\d.]+$/.test(n.latex)) return text(x, y, n.latex.replace("-", "−"), { size: 14, anchor });
  const f = latexToSvg(n.latex, { fontSize: 13, color: INK.line });
  return formula(anchor === "middle" ? x - f.width / 2 : anchor === "end" ? x - f.width : x, anchor === "middle" ? y - (y > 0 ? 8 : f.height) : y - f.height / 2, n.latex, INK.line, 13);
}

/** One function alone, in the same frame, to lie exactly over the axes. */
export function curvePicture({ plane: p, width, height, config }: Axes, index: number) {
  const { x, y, w, h } = p.box;
  const c = compile(written(config)[index]);
  const drawn = curve(c.f, p, COLORS[index]);
  return wrap(`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${x} ${y} ${w} ${h}">${drawn}</svg>`, width, height);
}

export interface Picture { svg: string; width: number; height: number }
const wrap = (body: string, width: number, height: number, scale = 3): Picture => ({
  svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${(width * scale).toFixed(1)}" height="${(height * scale).toFixed(1)}" viewBox="0 0 ${width} ${height.toFixed(2)}">${body}</svg>`,
  width,
  height,
});
/** The axes with everything that is under the cover, for the tool. */
export function previewPicture(a: Axes, revealed: boolean): Picture {
  const inner = (s: string) => s.replace(/^<svg[^>]*>|<\/svg>$/g, "");
  return wrap(inner(axesPicture(a).svg) + (revealed ? written(a.config).map((_, i) => inner(curvePicture(a, i).svg)).join("") : ""), a.width, a.height, 1);
}
