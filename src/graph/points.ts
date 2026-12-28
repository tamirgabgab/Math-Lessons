import { hasVariable } from "../analysis/poly";
import { evaluate, num, substitute, variable, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { Notes, tex } from "../steps/common";
import { readCondition } from "../piecewise/read";
import type { Root } from "../steps/sets";
import { pointTex, readFun, valueAt, zerosOf, type Fun } from "../study/base";
import { study } from "../study/study";
import { KEY_POINT, type DesmosItem } from "./list";
import type { GraphSeed } from "./seed";
import { boardRows } from "./toBoard";

/** The points of a graph that are worth marking. Pure: the panel shows them covered, and a click puts one on the graph. */
export interface MarkedPoint {
  /** By its place, so the graph itself says which points are shown. */
  id: string;
  /** Of this row alone: the same place can be the answer to another question too. */
  key: string;
  /** "מקסימום, חיתוך עם ציר y" */
  what: string;
  /** (\sqrt{2},\ 3) */
  tex: string;
  expression: GraphSeed["expressions"][number];
}
export interface PointGroup {
  /** The function, or the two of them. */
  of: string[];
  points: MarkedPoint[];
}

/** Where a function is looked at. `open`: ends that aren't in it. */
interface Within { from: string; to: string; closed: true; ends: [number, number]; open: number[]; /** Nothing was written for the left end or the right one, and the picture isn't a reason to stop. */ free?: [boolean, boolean] }
export interface View { xmin: number; xmax: number }

/** Waves meet the axis forever, so with them only what is seen is looked at. shortcut: at most 40 units of it. */
function seen({ xmin, xmax }: View): Within {
  const [middle, half] = [(xmin + xmax) / 2, Math.min(20, (xmax - xmin) / 2)];
  const [from, to] = [middle - half, middle + half].map((v) => String(Number(v.toFixed(4))));
  const ends: [number, number] = [Number(from), Number(to)];
  return { from, to, closed: true, ends, open: ends };
}

/** The range that is written after a function, 0 < x \le 2. With one end, the other one is where the picture ends. */
function rangeIn(condition: string, v: string, view: View, wave: boolean): Within {
  const part = readCondition(condition, v);
  if (part === "rest" || part.not) throw new Error();
  const { from, to, ends } = seen(view);
  const [lo, hi] = [part.lo, part.hi].map((end, i) => ({
    // an end with many digits isn't exactly what it's written like
    text: !end ? [from, to][i] : evaluate(end.x.expr, {}) === end.x.value ? tex(end.x.expr) : String(end.x.value),
    value: end ? end.x.value : ends[i],
    open: !end?.within,
  }));
  if (lo.value >= hi.value) throw new Error();
  return { from: lo.text, to: hi.text, closed: true, ends: [lo.value, hi.value], open: [lo, hi].filter((e) => e.open).map((e) => e.value), free: [!wave && !part.lo, !wave && !part.hi] };
}
export const isOpen = (x: number, within: Within | null) => Boolean(within?.open.some((end) => Math.abs(end - x) < 1e-7));

const KINDS = { x: "חיתוך עם ציר x", y: "חיתוך עם ציר y", max: "מקסימום", min: "מינימום", inflection: "נקודת פיתול", meet: "נקודת חיתוך" } as const;
type Found = { what: string; x: Root; y: Root };

function marksOf(of: string[], found: readonly Found[]): PointGroup {
  const out = new Map<string, MarkedPoint>();
  const place = (r: Root) => Number(r.value.toFixed(6)) || 0;
  for (const { what, x, y } of [...found].sort((a, b) => place(a.x) - place(b.x))) {
    const id = `${KEY_POINT}${place(x)},${place(y)}`;
    const before = out.get(id);
    const all = before ? `${before.what}, ${what}` : what;
    const at = pointTex(x, y);
    const kind = /מקסימום/.test(all) ? "\\max:" : /מינימום/.test(all) ? "\\min:" : "";
    out.set(id, { id, key: `${of.join("|")} ${id}`, what: all, tex: at, expression: { id, latex: `\\left(${place(x)},${place(y)}\\right)`, color: "#000000", fixed: true, label: `\`${kind}${at.replace(/\\ /g, "")}\`` } });
  }
  return { of, points: [...out.values()] };
}

/** What the graph draws for the rows that are uncovered. A place that two of them share is one point, with the kind if one of them has it. */
export function drawnFor(points: readonly MarkedPoint[], shown: ReadonlySet<string>): Map<string, MarkedPoint["expression"]> {
  const out = new Map<string, MarkedPoint["expression"]>();
  for (const { id, key, expression } of points) {
    if (shown.has(key) && !out.get(id)?.label?.includes(":")) out.set(id, expression);
  }
  return out;
}

/** A function of the graph, in x, and where it's drawn. */
export interface GraphFunction { id: string; latex: string; f: Expr; constant: boolean; within: Within | null; /** A range is written after it. */ limited: boolean }
/** The functions of a graph, with the values that the sliders have now. `skipped`: rows that aren't a function of x that we can read. */
export function functionsOf(items: readonly DesmosItem[], view: View): { read: GraphFunction[]; skipped: string[] } {
  const skipped: string[] = [];
  const read = boardRows(items).flatMap(({ id, letters, values = letters }) => {
    // a point or a line x = 2 has nothing to look for
    if (/^\s*(?:[A-Z]\w?)?(?:\\left)?\(.*,.*\)\s*$/.test(values) || /^\s*x\s*=\s*-?[\d.]+\s*$/.test(values)) return [];
    try {
      const [rule, condition] = values.split(",\\quad ");
      // F(x), f_{1}(x): the name doesn't matter
      const named = rule.replace(/^\s*[a-zA-Z](?:_(?:\{\w+\}|\w))?\s*(?:\\left)?\(\s*([a-z])\s*(?:\\right)?\)\s*=/, "f($1)=");
      if (!/^\s*(?:y|f\([a-z]\))\s*=/.test(named) && /[=<>]|\\[lg]eq?\b/.test(named)) throw new Error();
      const input = readFunction(named);
      if (input.parameters.length) throw new Error();
      const f = substitute(input.expr, input.v, variable("x"));
      return [{ id, latex: values, f, constant: !hasVariable(f), limited: Boolean(condition), within: condition ? rangeIn(condition, input.v, view, input.trig) : input.trig ? seen(view) : null }];
    } catch {
      skipped.push(values);
      return [];
    }
  });
  return { read, skipped };
}

/** Where two graphs meet, or one meets the axis. null: both are constant. */
export function meetings(a: GraphFunction, b: GraphFunction | null): { f: Fun; roots: Root[]; one: GraphFunction; other: GraphFunction | null } | null {
  const [one, other] = a.constant && b ? [b, a] : [a, b];
  if (one.constant) return null;
  const f = readFun(`y=${tex(one.f)}`, one.within ?? other?.within ?? null);
  return { f, roots: zerosOf(f.f, f, new Notes(), other?.f ?? num(0)).roots, one, other };
}

/** What the functions of a graph have. */
export function pointsOf(items: readonly DesmosItem[], view: View, inflections: boolean): { groups: PointGroup[]; skipped: string[] } {
  const zero: Root = { expr: num(0), value: 0 };
  const { read, skipped } = functionsOf(items, view);
  const groups: PointGroup[] = [];
  for (const { latex, f, within, constant } of read) {
    try {
      const crosses = !within || (within.ends[0] <= 0 && within.ends[1] >= 0);
      const found: Found[] = constant
        ? crosses ? [{ what: KINDS.y, x: zero, y: { expr: f, value: evaluate(f, {}) } }] : []
        : study(`y=${tex(f)}`, within, inflections).points.map((p) => ({ what: `${KINDS[p.kind]}${p.edge ? " בקצה" : ""}`, x: p.x, y: p.y }));
      groups.push(marksOf([latex], found.filter((p) => !isOpen(p.x.value, within))));
    } catch {
      skipped.push(latex);
    }
  }
  read.forEach((a, i) => {
    for (const b of read.slice(i + 1)) {
      try {
        const met = meetings(a, b);
        if (!met) continue;
        const { f, one } = met;
        const other = met.other!;
        // a constant has no domain of its own, so it borrows a line for its range
        const g = readFun(`y=${other.constant ? "x" : tex(other.f)}`, other.within ?? one.within);
        const roots = met.roots.filter(({ value: x }) => f.defined(x) && g.defined(x) && !isOpen(x, one.within) && !isOpen(x, other.within));
        if (roots.length) groups.push(marksOf([a.latex, b.latex], roots.map((x) => ({ what: KINDS.meet, x, y: valueAt(f.f, "x", x) }))));
      } catch {
        // the same function twice, or an equation that has no way: there is nothing to show
      }
    }
  });
  return { groups, skipped };
}

/** The one that passes nearest to a click. null: none of them is near it. */
export function nearestTo<T extends { value: (x: number) => number }>(at: { x: number; y: number }, view: View & { ymin?: number; ymax?: number }, list: readonly T[]): (T & { x: number }) | null {
  const [w, h] = [view.xmax - view.xmin, (view.ymax ?? 0) - (view.ymin ?? 0) || view.xmax - view.xmin];
  let best: { far: number; one: T & { x: number } } | null = null;
  for (const one of list) for (let i = -40; i <= 40; i++) {
    const x = at.x + (i / 40) * 0.06 * w;
    const far = Math.hypot((x - at.x) / w, (one.value(x) - at.y) / h);
    if (far <= 0.06 && (!best || far < best.far)) best = { far, one: { ...one, x } };
  }
  return best?.one ?? null;
}
