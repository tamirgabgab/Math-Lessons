import { hasVariable } from "../analysis/poly";
import { bin, evaluate, num, toLatex } from "../investigate/expr";
import { piecesOf, plain, writeSet, type End, type Piece } from "../numberline/ranges";
import { readCondition, type Part } from "../piecewise/read";
import { at, Notes, tex } from "../steps/common";
import { domainStep } from "../steps/equation";
import { sortRoots, type Root } from "../steps/sets";
import { eq, pointTex, readFun, valueAt } from "../study/base";
import type { DesmosItem } from "./list";
import { functionsOf, meetings, nearestTo, type GraphFunction } from "./points";
import { desmosNumber, type GraphSeed } from "./seed";
import type { Seen } from "./tangent";

/** Where one graph is above another, f(x) > g(x), for two graphs that were clicked. Like an area, the graph itself keeps everything. Pure. */

/** The names are isolated, because a sign turns around in a Hebrew list. */
export const RELATIONS = [[">", "\u2066>\u2069"], ["\\ge ", "\u2066≥\u2069"], ["<", "\u2066<\u2069"], ["\\le ", "\u2066≤\u2069"]] as const;
export type Relation = (typeof RELATIONS)[number][0];
export interface GraphWhere {
  n: number;
  f: string;
  /** "0" is the x-axis. */
  g: string;
  rel: Relation;
  /** "0\le x\le 2\pi", when a graph is drawn only there. */
  range: string;
  /** The colours and the points are on the graph. */
  open: boolean;
}
const COLOURS = ["#fa7e19", "#388c46", "#6042a6", "#c74440"];
const r = String.raw;
const id = (n: number, part: string) => `where:${n}:${part}`;
const [F, G] = [(n: number) => r`F_{w${n}}\left(x\right)`, (n: number) => r`G_{w${n}}\left(x\right)`];

export const wheresOn = (items: readonly DesmosItem[]): GraphWhere[] =>
  items.flatMap((e) => {
    const n = Number(/^where:(\d+):r$/.exec(e.id ?? "")?.[1]);
    const said = /^F_\{w\d+\}\\left\(x\\right\)(>|<|\\ge |\\le )G_\{w\d+\}\\left\(x\\right\)(?:\\left\\\{(.*)\\right\\\})?$/.exec(e.latex ?? "");
    const rule = (part: string) => items.find((x) => x.id === id(n, part))?.latex?.replace(/^.*?=/, "");
    const [f, g] = [rule("f"), rule("g")];
    return n && said && f && g ? [{ n, f, g, rel: said[1] as Relation, range: said[2] ?? "", open: items.some((x) => x.id === id(n, "on")) }] : [];
  });

export const AXIS: GraphFunction = { id: "axis", latex: "y=0", f: num(0), constant: true, limited: false, within: null };
/** The graph that a click means; the x-axis is one of them. */
export function graphAt(items: readonly DesmosItem[], view: Seen, place: { x: number; y: number }): GraphFunction {
  const best = nearestTo(place, view, [...functionsOf(items, view).read, AXIS].map((of) => ({ of, value: (x: number) => (!of.limited || (x >= of.within!.ends[0] && x <= of.within!.ends[1]) ? evaluate(of.f, { x }) : NaN) })));
  if (!best) throw new Error("אין כאן פונקציה שאפשר לקרוא. לוחצים על הקו של הפונקציה עצמו, או על ציר x");
  return best.of;
}

/** The part of the axis where both are looked at: a range that is written after a function, or what is seen of a wave. */
function rangeOf(f: GraphFunction, g: GraphFunction): string {
  const both = [f, g].flatMap((h) => h.within ?? []);
  if (!both.length) return "";
  const [from] = both.filter((w) => !w.free?.[0]).sort((a, b) => b.ends[0] - a.ends[0]);
  const [to] = both.filter((w) => !w.free?.[1]).sort((a, b) => a.ends[1] - b.ends[1]);
  if (from && to && from.ends[0] >= to.ends[1]) throw new Error("לשתי הפונקציות אין תחום משותף");
  const open = (x: number) => both.some((w) => w.open.some((end) => Math.abs(end - x) < 1e-9));
  if (!to) return from ? `x${open(from.ends[0]) ? ">" : "\\ge "}${from.from}` : "";
  return `${from ? `${from.from}${open(from.ends[0]) ? "<" : "\\le "}` : ""}x${open(to.ends[1]) ? "<" : "\\le "}${to.to}`;
}

/** f and g, one against the other. `open`: the answer isn't covered. */
export function compareOn(items: readonly DesmosItem[], f: GraphFunction, g: GraphFunction, open = false): GraphSeed {
  if (f.id === g.id) throw new Error("צריך ללחוץ על שני גרפים שונים");
  const n = Math.max(0, ...items.map((e) => Number(/^where:(\d+):/.exec(e.id ?? "")?.[1] ?? 0))) + 1;
  const found: GraphWhere = { n, f: toLatex(f.f), g: toLatex(g.f), rel: ">", range: rangeOf(f, g), open };
  solvedWhere(found); // says why there is no answer
  return {
    expressions: [
      { id: id(n, "f"), latex: `${F(n)}=${found.f}`, hidden: true },
      { id: id(n, "g"), latex: `${G(n)}=${found.g}`, hidden: true },
      ...rowsOf(found),
    ],
  };
}

export interface SolvedWhere {
  /** x²>x+2 */
  question: string;
  answer: string;
  /** The equation, its solutions, and the answer. */
  way: string[];
  pieces: Piece[];
  meet: { x: Root; y: Root }[];
  approx: boolean;
  verified: boolean;
}
const solvedOnes = new Map<string, SolvedWhere>();
export function solvedWhere({ f, g, rel, range }: GraphWhere): SolvedWhere {
  const key = [f, g, rel, range].join("|");
  const known = solvedOnes.get(key);
  if (known) return known;
  const { lo, hi } = range ? (readCondition(range, "x") as Part) : { lo: null, hi: null };
  // the solvers know only a range with two ends
  const part = lo && hi ? r`\left\{${range}\right\}` : "";
  const { read } = functionsOf([{ id: "f", latex: `y=${f}${part}` }, { id: "g", latex: `y=${g}${part}` }], { xmin: -10, xmax: 10 });
  const [a, b] = ["f", "g"].map((name) => read.find((x) => x.id === name));
  if (!a || !b) throw new Error("את אחת הפונקציות אי אפשר לקרוא");
  // a constant is defined everywhere
  const funs = [a, b].flatMap((h) => (h.constant ? [] : [readFun(`y=${tex(h.f)}`, a.within)]));
  const inside = (d: number, within: boolean) => d > (within ? -1e-9 : 1e-9);
  const inRange = (x: number, closed = false) => (!lo || inside(x - lo.x.value, closed || lo.within)) && (!hi || inside(hi.x.value - x, closed || hi.within));
  const roots = (a.constant && b.constant ? [] : meetings(a, b)!.roots).filter((x) => inRange(x.value) && funs.every((h) => h.defined(x.value)));
  const holds = (x: number) => {
    const d = at(a.f, "x", x) - at(b.f, "x", x);
    if (!Number.isFinite(d) || !inRange(x) || !funs.every((h) => h.defined(x))) return false;
    if (roots.some((z) => Math.abs(z.value - x) < 1e-9)) return rel.length > 1;
    return rel === ">" || rel === "\\ge " ? d > 0 : d < 0;
  };
  const points = sortRoots([...roots, ...funs.flatMap((h) => h.cuts), ...[lo, hi].flatMap((end) => (end ? [end.x] : []))]).filter((p) => inRange(p.value, true));
  const pieces = piecesOf(plain(points), holds);
  // between two points nothing may change, or one of them is missing
  const [first, last] = [points[0]?.value ?? 0, points[points.length - 1]?.value ?? 0];
  const [low, high] = [lo?.x.value ?? Math.min(first, 0) - 20, hi?.x.value ?? Math.max(last, 0) + 20];
  const verified = Array.from({ length: 800 }, (_, i) => low + ((i + 0.37) * (high - low)) / 800).every((x) => holds(x) === pieces.some((p) => (!p.from || x > p.from.value) && (!p.to || x < p.to.value)) || points.some((p) => Math.abs(p.value - x) < 1e-4));
  const set = writeSet(pieces);
  const answer = set === "\\varnothing" ? "\\text{אין פתרון}" : set;
  const tail = range ? r`,\quad ${range}` : "";
  const [L, R] = [tex(a.f), tex(b.f)];
  const domain = domainStep(bin("-", a.f, b.f), "x", new Notes()).set;
  const solved = {
    question: `${L}${rel}${R}${tail}`,
    answer,
    way: [
      ...(/mathbb/.test(domain) ? [] : [r`\text{תחום ההגדרה: }${domain}`]),
      `${L}=${R}${tail}`,
      roots.length ? roots.map((x) => `x${eq(x)}`).join(",\\quad ") : "\\text{הגרפים לא נפגשים}",
      `${L}${rel}${R}\\ \\Rightarrow\\ ${answer}`,
    ],
    pieces,
    meet: roots.map((x) => ({ x, y: valueAt(hasVariable(b.f) ? b.f : a.f, "x", x) })),
    approx: points.some((p) => p.approx),
    verified,
  };
  solvedOnes.set(key, solved);
  return solved;
}

/** What is on the graph beside the two hidden copies: the question, hidden too, and when it's open also the colours and the points. */
function rowsOf(w: GraphWhere): GraphSeed["expressions"] {
  const { n, rel, range, open } = w;
  const part = range && r`\left\{${range}\right\}`;
  const color = COLOURS[(n - 1) % COLOURS.length];
  const [f, g] = [F(n), G(n)];
  const rows: GraphSeed["expressions"] = [{ id: id(n, "r"), latex: `${f}${rel}${g}${part}`, hidden: true }];
  if (!open) return rows;
  const { pieces, meet } = solvedWhere(w);
  const where = r`${part}\left\{${f}${rel}${g}\right\}`;
  const ends = new Map(pieces.flatMap(({ from, to }) => [from, to]).filter((e): e is End => e !== null).map((e) => [e.value, e]));
  const place = (v: number) => desmosNumber(v, 10);
  // a meeting point on the axis is itself the end that is drawn there
  const end = ({ x, y }: { x: Root; y: Root }) => (Math.abs(y.value) < 1e-9 ? ends.get(x.value) : undefined);
  return [
    ...rows,
    { id: id(n, "on"), latex: `${f}${where}`, color, thick: true },
    { id: id(n, "axis"), latex: `y=0${where}`, color, thick: true },
    ...meet.map((m) => ({ ...m, end: end(m) })).map(({ x, y, end }, i) => ({ id: id(n, `p${i}`), latex: r`\left(${place(x.value)},${place(y.value)}\right)`, color: "#000000", fixed: true, label: `\`${pointTex(x, y).replace(/\\ /g, "")}\``, open: end && !end.closed })),
    ...[...ends.values()].filter((e) => !meet.some((m) => end(m) === e)).map((e, i) => ({ id: id(n, `e${i}`), latex: r`\left(${place(e.value)},0\right)`, color, fixed: true, open: !e.closed })),
  ];
}
const marks = (items: readonly DesmosItem[], n: number) => items.flatMap((e) => (e.id?.startsWith(id(n, "")) ? [e.id] : []));

/** The same two graphs with another sign, or covered and uncovered. */
export const changedWhere = (items: readonly DesmosItem[], w: GraphWhere): GraphSeed => ({ expressions: rowsOf(w), removed: marks(items, w.n).filter((x) => !/:[fg]$/.test(x)) });
export const withoutWhere = (items: readonly DesmosItem[], n: number): GraphSeed => ({ expressions: [], removed: marks(items, n) });
