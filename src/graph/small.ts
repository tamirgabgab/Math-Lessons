import { definitionParts } from "../solve/latexToGgb";
import { axes, clipped, compile, curve, planeOf, type Compiled } from "../sim/plane";

/** A small graph of one function, drawn by us, so it needs no internet. Pure. */

const [W, H] = [340, 250];
const BOX = { x: 14, y: 10, w: W - 28, h: H - 22 };

/** f(x) = …, y = …, or an expression with x in it. An equation isn't a function, and its graph would show the solutions. */
export function functionIn(latex: string): Compiled | null {
  const def = definitionParts(latex.trim());
  if (def && /\(\s*[A-Z]/.test(def.lhs)) return null; // P(A)
  try {
    const f = compile(latex);
    return def || new RegExp(`(?<![a-zA-Z\\\\])${f.v}`).test(latex) ? f : null;
  } catch {
    return null;
  }
}

/** Where something happens: zeros, turning points, and the ends of the domain. */
function special(fn: Compiled, reach = 20): { x: number; cut: boolean }[] {
  const { f, df } = fn;
  const found: { x: number; cut: boolean }[] = [];
  const n = 4000;
  let last: { x: number; y: number; d: number } | null = null;
  for (let i = 0; i <= n; i++) {
    const x = -reach + (2 * reach * (i + 0.37)) / n;
    const now = { x, y: f(x), d: df(x) };
    if (last && Number.isFinite(last.y) !== Number.isFinite(now.y)) {
      if (Math.min(Math.abs(last.y) || 0, Math.abs(now.y) || 0) < 1e50) found.push({ x, cut: true }); // and not e^x, that is only too big
    } else if (last && Number.isFinite(now.y)) {
      const [changes, turns] = [last.y * now.y < 0, last.d * now.d < 0];
      const jumps = Math.abs(now.y - last.y) > 1 && Math.abs(now.y - last.y) > 20 * (Math.abs(last.d) + Math.abs(now.d)) * ((2 * reach) / n) || (changes && Math.min(Math.abs(last.y), Math.abs(now.y)) > 20);
      if (changes || turns || jumps) found.push({ x: (last.x + x) / 2, cut: jumps });
    }
    last = now;
  }
  // x² − 2500 has its zeros further away
  const far = found.length < 2 && reach < 2000 ? special(fn, reach * 10) : [];
  if (far.length > found.length) return far;
  // a wave goes on for ever, so what is near the axis is enough
  return found.sort((a, b) => Math.abs(a.x) - Math.abs(b.x)).slice(0, 7);
}

const pictures = new Map<string, string | null>();
export function smallGraph(latex: string): { svg: string; width: number; height: number } | null {
  if (!pictures.has(latex)) {
    const fn = functionIn(latex);
    pictures.set(latex, fn && draw(fn));
  }
  const svg = pictures.get(latex);
  return svg ? { svg, width: W, height: H } : null;
}

function draw(fn: Compiled): string | null {
  const { f } = fn;
  const at = special(fn);
  const xs = [0, ...at.map((p) => p.x)];
  const [low, high] = [Math.min(...xs), Math.max(...xs)];
  const wide = Math.max(4, high - low);
  const [left, right] = [(low + high) / 2 - wide * 0.85, (low + high) / 2 + wide * 0.85];
  const values = Array.from({ length: 300 }, (_, i) => f(left + ((right - left) * (i + 0.5)) / 300)).filter(Number.isFinite).sort((a, b) => a - b);
  if (!values.length) return null;
  const q = (t: number) => values[Math.floor((values.length - 1) * t)];
  const known = [0, f(0), ...at.filter((p) => !p.cut).map((p) => f(p.x))].filter(Number.isFinite);
  let [bottom, top] = [Math.min(...known), Math.max(...known)];
  // around the special points, unless they are all on one level, or the function has an asymptote
  const room = at.some((p) => p.cut) || top - bottom < 0.002 * (q(0.9) - q(0.1)) ? Infinity : Math.max(0.8 * (top - bottom), 1e-6);
  [bottom, top] = [Math.min(bottom, Math.max(bottom - room, q(0.08))), Math.max(top, Math.min(top + room, q(0.92)))];
  const pad = Math.max(top - bottom, 0.01) * 0.12;
  const p = planeOf(left, right, bottom - pad, top + pad, BOX);
  const line = curve(f, p);
  return line && `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${axes(p, 6)}${clipped(line, BOX)}</svg>`;
}
