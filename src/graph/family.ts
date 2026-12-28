import { evaluate, parseExpr, type Env } from "../investigate/expr";
import { behaviour, type Behaviour } from "../letters/study";
import { lettersIn, replaceLetter } from "../math/replaceLetter";
import { casesOn } from "../sim/parameters";
import { latexToGgb } from "../solve/latexToGgb";
import { graphExpressions, palette } from "./fromLatex";
import { desmosNumber, type GraphSeed } from "./seed";

/** A function with a parameter: the graphs of several values together, and one graph that a slider moves. Pure. */

export interface FamilyInput {
  latex: string;
  /** The parameter, as in LaTeX. */
  letter: string;
  /** "-2, 0, 3" */
  values: string;
  min: string;
  max: string;
  /** What the other letters are, by name. */
  others: Record<string, string>;
}

/** More graphs than this can't be told apart. */
export const MOST = 8;
/** Special values are looked for up to here, also when the slider goes on. */
const FAR = 50;
const readNumber = (raw: string, what: string) => {
  let v = NaN;
  try { v = evaluate(parseExpr(latexToGgb(raw).ggb), {}); } catch { /* not a number */ }
  if (!raw.trim() || !Number.isFinite(v)) throw new Error(`צריך לכתוב מספר ב${what}`);
  return v;
};

/** The letters that can be the parameter: the ones that Desmos would give a slider. */
export function parametersOf(latex: string): string[] {
  const all = lettersIn(latex);
  return graphExpressions(latex).flatMap((e) => (e.slider ? [e.latex.split("=")[0]] : [])).filter((l) => all.has(l));
}

/** The one curve of the function, written for Desmos without the name of the function. */
function curveOf(latex: string): string {
  const [curve, ...more] = graphExpressions(latex).filter((e) => !e.slider).map((e) => e.latex);
  if (more.length || !/^[^<>]*=[^<>]*$/.test(curve) || /\\[lg]e(?![a-z])/.test(curve)) throw new Error("צריך פונקציה אחת או עקומה אחת, למשל f(x)=x^2+a");
  // x² + (−2) is x² − 2, but (−2)² keeps its brackets
  return curve.replace(/^[a-zA-Z]\\left\(x\\right\)=/, "y=").replace(/([+={])\\left\((-[\d.]+)\\right\)(?!\^)/g, (_, before, v) => (before === "+" ? v : before + v));
}

/** Is there something to show for this equation? */
export const hasParameter = (latex: string): boolean => {
  try {
    return parametersOf(latex).length > 0 && curveOf(latex) !== "";
  } catch {
    return false;
  }
};

type Point = [number, number];
/** Points of a curve inside the window. For y = f(x) by its values, and for x² + y² = 4 by where the two sides are equal. */
function pointsOf(curve: string, S: number): Point[] {
  const [a, b] = curve.split("=").map((side) => parseExpr(latexToGgb(side).ggb));
  const N = 120;
  const direct = /^y=[^y]*$/.test(curve);
  const out: Point[] = [];
  for (let i = N; i >= 0; i--) {
    const x = S * 1.35 * ((2 * i) / N - 1);
    if (direct) { const y = evaluate(b, { x }); if (Math.abs(y) < S * 0.88) out.push([x, y]); continue; }
    const gap = (y: number) => evaluate(a, { x, y }) - evaluate(b, { x, y });
    const heights = Array.from({ length: N + 1 }, (_, j) => S * 0.88 * ((2 * j) / N - 1.0013));
    const gaps = heights.map(gap);
    for (let k = 0; k < N; k++) {
      const [lo, hi, p, q] = [heights[k], heights[k + 1], gaps[k], gaps[k + 1]];
      // the sides change places here, and not at an asymptote
      if (p * q <= 0 && Math.abs(p) + Math.abs(q) < 50 * S) out.push([x, lo + ((hi - lo) * p) / (p - q || 1)]);
    }
  }
  return out;
}

/** Where to write the value of each curve: as far as it can be from the other curves and from what was already written. */
function labelPlaces(curves: Point[][], S: number): (Point | null)[] {
  const placed: Point[] = [];
  return curves.map((own, i) => {
    // what was written is wide, so it's far only by a third
    const others = [...curves.flatMap((c, k) => (k === i ? [] : c.map(([x, y]) => [x, y, 1]))), ...placed.map(([x, y]) => [x, y, 1 / 9])];
    let best: Point | null = null;
    let room = -1; // squared
    for (const [x, y] of own) {
      let near = (S / 4) ** 2;
      for (let k = 0; k < others.length && near > room; k++) near = Math.min(near, (others[k][0] - x) ** 2 * others[k][2] + (others[k][1] - y) ** 2);
      if (near > room + 1e-9) [best, room] = [[x, y], near];
    }
    if (best) placed.push(best);
    return best;
  });
}

/** What changes along the parameter. Not every function can be studied with letters, and then there is nothing to say. */
const modelOf = (latex: string): Behaviour | null => { try { return behaviour(latex); } catch { return null; } };

const SIZES = [5, 8, 15, 30];
/** Half the height of the window that shows what happens in every one of the graphs. */
function sizeFor(model: Behaviour | null, envs: Env[]): number {
  if (!model) return SIZES[1];
  const far = Math.max(0, ...envs.flatMap((env) => {
    if (model.signature(env) === null) return [];
    const { zeros, cuts, extremes } = model.points(env);
    return [...zeros, ...cuts, ...extremes.flatMap((e) => [e.x, e.y])].map(Math.abs);
  }));
  return SIZES.find((s) => s >= far * 1.25) ?? SIZES[SIZES.length - 1];
}

/** 0.1 for −5 to 5. */
function stepOf(width: number): number {
  const ten = 10 ** Math.floor(Math.log10(width / 100) + 1e-9);
  return Number((ten * ([5, 2, 1].find((k) => ten * k <= (width / 100) * 1.0001) ?? 1)).toPrecision(3));
}

interface Family { seed: GraphSeed; special: { value: number; text: string }[] }

/** The graph with its three ways to look at it. Throws a message in Hebrew. */
export function familyOf({ latex, letter, values, min, max, others }: FamilyInput): Family {
  const letters = parametersOf(latex);
  if (!letters.length) throw new Error("צריך פונקציה עם אות נוספת, למשל f(x)=x^2+a");
  if (!letters.includes(letter)) throw new Error("האות של הפרמטר לא מופיעה בפונקציה");
  const put = (source: string, name: string, tex: string) => replaceLetter(source, name, `\\left(${tex}\\right)`);
  const own = letters.filter((l) => l !== letter).reduce((s, l) => { const tex = others[l] ?? "1"; readNumber(tex, `אות ${l}`); return put(s, l, tex); }, latex);
  const list = values.split(",").map((s) => s.trim()).filter(Boolean).map((tex) => ({ tex, value: readNumber(tex, "רשימת הערכים") }));
  if (list.length > MOST) throw new Error(`אפשר לכתוב עד ${MOST} ערכים`);
  if (new Set(list.map((x) => x.value)).size < list.length) throw new Error("אחד הערכים כתוב פעמיים");
  const [lo, hi] = [readNumber(min, "תחילת הטווח"), readNumber(max, "סוף הטווח")];
  if (lo >= hi) throw new Error("תחילת הטווח צריכה להיות קטנה מהסוף");

  const model = modelOf(own);
  const name = model?.letters[0] ?? "";
  const special = model ? casesOn(model, name, {}, Math.min(FAR, Math.max(Math.abs(lo), Math.abs(hi)))).marks.filter((m) => m.at >= lo - 1e-9 && m.at <= hi + 1e-9).map((m) => ({ value: m.at || 0, text: m.text })) : [];
  const S = sizeFor(model, (list.length ? list.map((x) => x.value) : [1]).map((v) => ({ [name]: v })));

  const colors = palette();
  const curves = list.map((x) => curveOf(put(own, letter, x.tex)));
  const places = labelPlaces(curves.map((c) => pointsOf(c, S)), S);
  const step = stepOf(hi - lo);
  const start = lo <= 1 && hi >= 1 ? 1 : lo;
  const members = curves.map((c, i) => ({ id: `family${i}`, latex: c, color: colors[i % colors.length] }));
  const labels = places.flatMap((p, i) => (p ? [{ id: `family:${i}`, latex: `\\left(${desmosNumber(p[0], 4)},${desmosNumber(p[1], 6)}\\right)`, color: members[i].color, fixed: true, label: `\`${letter}=${list[i].tex}\`` }] : []));
  const moving = [
    { id: "moving", latex: curveOf(own), color: "#1e1e1e" },
    { id: "param", latex: `${letter}=${desmosNumber(start)}`, slider: { min: lo, max: hi, step, caption: "הפרמטר", ...(special.length ? { stops: special } : {}) } },
  ];
  const ids = (x: { id: string }[]) => x.map((e) => e.id);
  return {
    special,
    seed: {
      expressions: [...members, ...labels, ...moving],
      bounds: { left: -1.5 * S, right: 1.5 * S, bottom: -S, top: S },
      ...(list.length ? {
        modes: [
          { title: "יחד", hidden: ids(moving) },
          { title: "מחוון", hidden: ids([...members, ...labels]) },
          { title: "שניהם", hidden: [], pale: ids(members) },
        ],
      } : {}),
    },
  };
}
