import { evaluate, num, parseExpr, type Expr } from "../investigate/expr";
import { mapPieces, readParts, write, type Part, type Row } from "../math/parts";
import { latexToGgb } from "../solve/latexToGgb";
import { decimalTex, exactRatio, ratioOf } from "./calc";
import { lettersIn } from "./read";

/** The decimal value beside an exact one: x = √2/3 ≈ 0.471. Pure. */

const without = (tex: string, plus: string, minus: string) => tex.replace(/\\pm(?![a-zA-Z])/g, plus).replace(/\\mp(?![a-zA-Z])/g, minus).replace(/^\s*\+/, "");
/** 1½ is a sum, and not 1 times ½. */
export const mixed = (tex: string) => tex.replace(/(?<![\d.^_])(\d+)\s*(\\[dt]?frac\{(\d+)\}\{(\d+)\})/g, (all, whole: string, part: string, a: string, b: string) => (Number(a) < Number(b) ? `\\left(${whole}+${part}\\right)` : all));
/** An angle that isn't inside a sine: its value is wanted in degrees, and it's calculated in radians. */
const isAngle = (e: Expr): boolean =>
  e.t === "neg" ? isAngle(e.a) : e.t === "call" ? !/^(sin|cos|tan|cot)$/.test(e.fn) && e.args.some(isAngle) : e.t === "bin" && ((e.op === "/" && e.b.t === "num" && e.b.v === 180) || isAngle(e.a) || isAngle(e.b));
/** What is written, and with ± the two that it stands for. Throws when it can't be read. */
export const valuesOf = (tex: string): Expr[] => (/\\(?:pm|mp)(?![a-zA-Z])/.test(tex) ? [without(tex, "+", "-"), without(tex, "-", "+")] : [tex]).map((t) => parseExpr(latexToGgb(mixed(t)).ggb));

/** So many digits after the point. A smaller number keeps that many digits of its own, so that it never becomes 0. */
const short = (v: number, digits: number): number => Number(v.toFixed(digits)) || Number(v.toPrecision(digits));

const PLAIN = /^[-−+]?[\d.]+(?:(?:\\cdot|\\times)10\^\{?-?\d+\}?)?$/;
const lastSign = (piece: Row) => piece.reduce((last, p, i) => (p.kind === "relation" ? i : last), -1);
const isUnit = (p: Part) => p.kind === "space" || (!p.kids.length && /^\\(?:mathrm|text|operatorname)\{/.test(p.pieces[0]));

/** One equation with the value of its last side. null: there is nothing to add. */
function added(piece: Row, digits: number): Row | null {
  let end = piece.length;
  while (end && piece[end - 1].kind === "space") end--;
  let to = end;
  while (to && isUnit(piece[to - 1])) to--;
  const sign = lastSign(piece);
  const value = piece.slice(sign + 1, to);
  const tex = write(value.map(({ color: _, ...p }) => p));
  // 3·10⁸ is a number already
  if (!value.length || PLAIN.test(tex.replace(/\s|\\,/g, "")) || piece[sign]?.pieces[0] === "\\approx") return null;
  let exact: number[];
  let ratios: ReturnType<typeof ratioOf>[];
  try {
    const all = valuesOf(tex);
    if (all.some((e) => lettersIn(e).length)) return null;
    if (/\\circ/.test(tex) && all.some(isAngle)) return null;
    ratios = all.map(ratioOf);
    exact = all.map((e, i) => (ratios[i]?.n === 0n ? 0 : evaluate(e, {})));
  } catch {
    return null;
  }
  if (!exact.every(Number.isFinite)) return null;
  const rounded = exact.map((v) => short(v, digits));
  // = only when nothing was lost
  const same = rounded.every((v, i) => { const [a, b] = [ratios[i], exactRatio(num(v))]; return a && b && a.n === b.n && a.d === b.d; });
  const [a, b] = rounded.map(decimalTex);
  // in braces it stays one value of this equation
  const text = b === undefined ? a : `-${a}` === b ? `\\pm ${a}` : `-${b}` === a ? `\\mp ${b}` : `{${a}\\ \\text{או}\\ ${b}}`;
  const color = value[0].color;
  const more = [...readParts(`${same ? "=" : "\\approx "}${text}`), ...piece.slice(to, end)];
  return [...piece.slice(0, end), ...(color ? more.map((p) => ({ ...p, color })) : more), ...piece.slice(end)];
}

const MOST = 6;
/** Takes away a value that was added, with any number of digits. */
function removed(piece: Row): Row | null {
  const tex = write(piece);
  const sign = lastSign(piece);
  const before = piece.slice(0, Math.max(0, sign));
  return Array.from({ length: MOST }, (_, d) => added(before, d + 1)).some((x) => x && write(x) === tex) ? before : null;
}

/** Every exact value in the line gets its decimal one. When all of them have it, it goes away. null: there are only numbers. */
export function withDecimals(latex: string, digits: number): { latex: string; on: boolean } | null {
  const change = (by: (piece: Row) => Row | null) => {
    let any = false;
    const row = mapPieces(readParts(latex), (piece) => {
      const next = by(piece);
      any ||= next !== null;
      return next ?? piece;
    });
    return any ? write(row) : null;
  };
  try {
    const more = change((p) => added(p, digits));
    if (more !== null) return { latex: more, on: true };
    const less = change(removed);
    return less === null ? null : { latex: less, on: false };
  } catch {
    return null;
  }
}
