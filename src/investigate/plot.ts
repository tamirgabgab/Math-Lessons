import type { GraphSeed } from "../graph/seed";
import { evaluate, toLatex, type Expr } from "./expr";
import type { Investigation } from "./investigate";
import { hiValue, loValue } from "./intervals";
import type { Fn } from "./numeric";

export type Bounds = NonNullable<GraphSeed["bounds"]>;

/** A window that shows every special point, with some room around. */
export function windowFor(r: Investigation, extra: Fn[] = []): Bounds {
  const xs = [...r.points.map((p) => p.x.value), ...r.vertical.map((p) => p.value), ...r.domain.flatMap((d) => [loValue(d), hiValue(d)])].filter(Number.isFinite);
  if (!xs.length) xs.push(0);
  let left = Math.min(...xs);
  let right = Math.max(...xs);
  const wide = Math.max(right - left, 3);
  const [first, last] = [loValue(r.domain[0]), hiValue(r.domain[r.domain.length - 1])];
  left -= wide * (Number.isFinite(first) ? 0.12 : 0.6);
  right += wide * (Number.isFinite(last) ? 0.12 : 0.6);

  const { expr, v } = r.f;
  const fns: Fn[] = [(x) => evaluate(expr, { [v]: x }), ...extra];
  const known = [0, ...r.points.map((p) => p.y.value), ...r.horizontal.map((p) => p.value)].filter(Number.isFinite);
  // the special points decide the height; the rest of the graph may add a little more
  const low = Math.min(...known);
  const high = Math.max(...known);
  const room = (high - low) * 1.5 || Infinity;
  const ys = [...known];
  for (const f of fns) {
    // the middle of the values: near an asymptote the graph leaves the window
    const values = Array.from({ length: 200 }, (_, i) => f(left + ((right - left) * (i + 0.5)) / 200)).filter(Number.isFinite).sort((a, b) => a - b);
    if (values.length) ys.push(Math.max(low - room, values[Math.floor(values.length * 0.12)]), Math.min(high + room, values[Math.floor(values.length * 0.88)]));
  }
  const bottom = Math.min(...ys);
  const top = Math.max(...ys);
  const pad = Math.max(top - bottom, 0.5) * 0.2;
  return { left, right, bottom: bottom - pad, top: top + pad };
}

export const GRAPH_COLORS = { f: "#2d70b3", g: "#c74440", point: "#000000", asymptote: "#888888" };

const plain = (n: number) => String(Number(n.toFixed(6)));
const KIND = { max: "מקסימום", min: "מינימום", inflection: "פיתול" } as const;

/** The function with its asymptotes and special points, for a new Desmos graph. */
export function graphSeed(r: Investigation, { marks = true, extra = [] as { expr: Expr; color?: string }[] } = {}): GraphSeed {
  const { name, v, expr } = r.f;
  const inX = (e: Expr) => toLatex(e).replace(new RegExp(`(?<![\\\\a-zA-Z])${v}(?![a-zA-Z])`, "g"), "x");
  const lo = loValue(r.domain[0]);
  const hi = hiValue(r.domain[r.domain.length - 1]);
  // only needed when the teacher chose a range; the formula takes care of the rest
  const limits = Number.isFinite(lo) && Number.isFinite(hi) ? `\\left\\{${plain(lo)}\\le x\\le ${plain(hi)}\\right\\}` : "";
  const fn = /^[fgh]$/.test(name) ? `${name}\\left(x\\right)` : "y";
  return {
    expressions: [
      { latex: `${fn}=${inX(expr)}${limits}`, color: GRAPH_COLORS.f },
      ...extra.map((e) => ({ latex: `y=${inX(e.expr)}${limits}`, color: e.color ?? GRAPH_COLORS.g })),
      ...(marks
        ? [
            ...r.vertical.map((p) => ({ latex: `x=${p.latex}`, color: GRAPH_COLORS.asymptote, dashed: true })),
            ...r.horizontal.map((p) => ({ latex: `y=${p.latex}`, color: GRAPH_COLORS.asymptote, dashed: true })),
            ...r.points.filter((p, i, all) => !(p.kind in KIND) ? !all.some((q, j) => j > i && Math.abs(q.x.value - p.x.value) < 1e-9 && q.kind in KIND) : true).filter((p) => Number.isFinite(p.x.value) && Number.isFinite(p.y.value)).map((p) => ({
              latex: `\\left(${plain(p.x.value)},${plain(p.y.value)}\\right)`,
              color: GRAPH_COLORS.point,
              ...(p.kind === "hole" ? { open: true } : {}),
              ...(p.kind in KIND ? { label: KIND[p.kind as keyof typeof KIND] } : {}),
            })),
          ]
        : []),
    ],
    bounds: windowFor(r, extra.map((e) => (x: number) => evaluate(e.expr, { [v]: x }))),
  };
}

/** Path of one curve, broken where it leaves the window or isn't defined. */
function curve(f: Fn, b: Bounds, width: number, height: number): string {
  const X = (x: number) => ((x - b.left) / (b.right - b.left)) * width;
  const Y = (y: number) => ((b.top - y) / (b.top - b.bottom)) * height;
  const n = 700;
  let path = "";
  let pen = false;
  let prev = NaN;
  for (let i = 0; i <= n; i++) {
    const x = b.left + ((b.right - b.left) * i) / n;
    const y = f(x);
    const jump = Math.abs(y - prev) > (b.top - b.bottom) * 1.5;
    if (!Number.isFinite(y) || jump) pen = false;
    if (Number.isFinite(y)) {
      const cy = Math.min(height * 2, Math.max(-height, Y(y)));
      path += `${pen ? "L" : "M"}${X(x).toFixed(1)} ${cy.toFixed(1)}`;
      pen = true;
    }
    prev = y;
  }
  return path;
}

/** Small graphs side by side, each with a Hebrew letter: "which of these is the graph of …". */
export function plotGrid(fns: readonly Fn[], b: Bounds, { cell = { width: 260, height: 190 }, scale = 3 } = {}): { svg: string; width: number; height: number } {
  const gap = 22;
  const label = 26;
  const letters = ["א", "ב", "ג", "ד"];
  const width = cell.width * 2 + gap;
  const height = (cell.height + label) * 2 + gap;
  const axisX = Math.min(cell.height, Math.max(0, (b.top / (b.top - b.bottom)) * cell.height));
  const axisY = Math.min(cell.width, Math.max(0, (-b.left / (b.right - b.left)) * cell.width));
  const cells = fns.map((f, i) => {
    const x = i % 2 === 0 ? cell.width + gap : 0; // the first one is on the right
    const y = Math.floor(i / 2) * (cell.height + label + gap);
    return (
      `<g transform="translate(${x} ${y})">` +
      `<text x="${cell.width - 4}" y="18" text-anchor="end" font-family="Rubik, Arial, sans-serif" font-size="18" font-weight="600" fill="#1e1e1e">${letters[i]}</text>` +
      `<svg x="0" y="${label}" width="${cell.width}" height="${cell.height}" viewBox="0 0 ${cell.width} ${cell.height}">` +
      `<rect x="0.5" y="0.5" width="${cell.width - 1}" height="${cell.height - 1}" fill="none" stroke="#ced4da"/>` +
      `<path d="M0 ${axisX}H${cell.width}M${axisY} 0V${cell.height}" stroke="#868e96" stroke-width="1.2" fill="none"/>` +
      `<path d="${curve(f, b, cell.width, cell.height)}" stroke="#1971c2" stroke-width="2.4" fill="none" stroke-linejoin="round"/>` +
      `</svg></g>`
    );
  });
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${width * scale}" height="${height * scale}" viewBox="0 0 ${width} ${height}">${cells.join("")}</svg>`,
    width,
    height,
  };
}
