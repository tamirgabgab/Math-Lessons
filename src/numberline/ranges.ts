import { definitionParts } from "../solve/latexToGgb";
import { hasVariable } from "../analysis/poly";
import { num, type Expr } from "../investigate/expr";
import { at, NoWay, Notes, tex } from "../steps/common";
import { ALL, conditions, edges, satisfied, solveIt, type Condition } from "../steps/equation";
import { solveInequality, type Part } from "../steps/inequality";
import { readExercise } from "../steps/read";
import { between, sortRoots, type Root } from "../steps/sets";
import { readable } from "../storage/searchText";

/** One end of a range. `tex` keeps the exact form of a number such as √2. */
export interface End {
  value: number;
  tex: string;
  closed: boolean;
}
/** null is infinity. One number alone is a piece whose two ends are the same. */
export interface Piece {
  from: End | null;
  to: End | null;
}
export interface Row {
  /** What is written beside the range. */
  name: string;
  pieces: Piece[];
}
export type Mode = "and" | "or" | "none";

export const LIMIT = 5;

export const inside = (p: Piece, x: number) =>
  (!p.from || x > p.from.value + 1e-9 || (p.from.closed && Math.abs(x - p.from.value) <= 1e-9)) && (!p.to || x < p.to.value - 1e-9 || (p.to.closed && Math.abs(x - p.to.value) <= 1e-9));
export const contains = (pieces: readonly Piece[], x: number) => pieces.some((p) => inside(p, x));

/** The pieces of the line where `holds` is true, when it can change only at the given points. */
export function piecesOf(points: readonly { value: number; tex: string }[], holds: (x: number) => boolean): Piece[] {
  const gaps = between(points.map((p) => ({ expr: num(p.value), value: p.value })));
  const out: Piece[] = [];
  let open: Piece | null = null;
  gaps.forEach((x, i) => {
    if (holds(x)) open ??= { from: i ? { ...points[i - 1], closed: false } : null, to: null };
    const p = points[i];
    if (!p) return;
    const here = holds(p.value);
    const next = holds(gaps[i + 1]);
    if (open && !(here && next)) {
      out.push({ ...open, to: { ...p, closed: here } });
      open = null;
    } else if (!open && here && !next) out.push({ from: { ...p, closed: true }, to: { ...p, closed: true } });
    if (!open && next) open = { from: { ...p, closed: here }, to: null };
  });
  if (open) out.push(open);
  return out;
}

export const plain = (roots: readonly Root[]) => sortRoots(roots).map((r) => ({ value: r.value, tex: r.approx ? String(Number(r.value.toFixed(3))) : tex(r.expr) }));

/** What all the rows have in common, or everything that at least one of them has. */
export function combine(rows: readonly Row[], mode: Mode): Piece[] {
  if (mode === "none" || !rows.length) return [];
  const ends = rows.flatMap((r) => r.pieces.flatMap((p) => [p.from, p.to])).filter((e) => e !== null).sort((a, b) => a.value - b.value);
  const points = ends.filter((e, i) => !i || e.value - ends[i - 1].value > 1e-9);
  return piecesOf(points, (x) => (mode === "and" ? rows.every((r) => contains(r.pieces, x)) : rows.some((r) => contains(r.pieces, x))));
}

/** The set as it is written in a notebook: x<1 ∨ 2≤x<5. */
export function writeSet(pieces: readonly Piece[], v = "x"): string {
  if (!pieces.length) return "\\varnothing";
  if (!pieces[0].from && !pieces[pieces.length - 1].to && pieces.every((p, i) => !i || p.from!.value === pieces[i - 1].to!.value))
    return pieces.length === 1 ? `${v}\\in\\mathbb{R}` : pieces.slice(1).map((p) => `${v}\\ne ${p.from!.tex}`).join(",\\ ");
  return pieces
    .map(({ from, to }) => {
      if (from && to && from.value === to.value) return `${v}=${from.tex}`;
      if (from && to) return `${from.tex}${from.closed ? "\\le " : "<"}${v}${to.closed ? "\\le " : "<"}${to.tex}`;
      return from ? `${v}${from.closed ? "\\ge " : ">"}${from.tex}` : `${v}${to!.closed ? "\\le " : "<"}${to!.tex}`;
    })
    .join("\\ \\lor\\ ");
}

/** The same set with brackets: (-∞, 1) ∪ [2, 5). */
export function writeIntervals(pieces: readonly Piece[]): string {
  if (!pieces.length) return "\\varnothing";
  return pieces
    .map(({ from, to }) => (from && to && from.value === to.value ? `\\{${from.tex}\\}` : `${from?.closed ? "[" : "("}${from?.tex ?? "-\\infty "},\\ ${to?.tex ?? "\\infty "}${to?.closed ? "]" : ")"}`))
    .join("\\cup ");
}
/** For a place that shows plain text. */
export const asText = (latex: string) => latex.split("\\ \\lor\\ ").map((s) => `\u2066${readable(s.replace(/\\varnothing/g, "∅").replace(/\\mathbb\{R\}/g, "ℝ").replace(/\\\{/g, "⟨").replace(/\\\}/g, "⟩")).replace(/⟨/g, "{").replace(/⟩/g, "}").replace(/-/g, "−").replace(/\s*([<>≤≥=≠∈])\s*/g, " $1 ").trim()}\u2069`).join(" או ");

const rowOf = (name: string, points: readonly Root[], holds: (x: number) => boolean): Row => ({ name, pieces: piecesOf(plain(points), holds) });

function equal(L: Expr, R: Expr, v: string, but: boolean, name: string): Row {
  const found = solveIt(L, R, v, new Notes());
  if (found === ALL) return { name, pieces: but ? [] : [{ from: null, to: null }] };
  const on = (x: number) => found.some((r) => Math.abs(r.value - x) < 1e-9);
  return rowOf(name, found, (x) => on(x) !== but);
}

function solved(parts: readonly Part[], v: string, name: string): Row {
  const list = parts.map((p) => solveInequality(p.L, p.rel, p.R, v));
  return rowOf(name, list.flatMap((s) => s.points), (x) => list.every((s) => s.holds(x)));
}

function ofCondition(c: Condition, v: string): Row {
  const points = edges([c], v);
  if (!points) throw new NoWay(`לא הצלחתי למצוא מתי $${tex(c.e)}$ מתאפס`);
  return rowOf(`${tex(c.e)}${c.rel}0`, points, (x) => satisfied(c, at(c.e, v, x)));
}

/** A line that was typed: an inequality, a double one, a system, x≠2, a set such as x<1 ∨ x>3, or a function, which gives the conditions of its domain. */
export function readRows(latex: string): { v: string; rows: Row[]; domain?: boolean } {
  const source = latex.trim();
  if (!source) throw new NoWay("כותבים כאן אי־שוויון, למשל $x^2-4\\le 0$, או פונקציה כדי למצוא את תחום ההגדרה שלה");
  const real = /^([a-zA-Z])\s*\\in\s*\\mathbb\s*\{?R\}?$/.exec(source);
  if (real) return { v: real[1], rows: [{ name: source, pieces: [{ from: null, to: null }] }] };
  const choices = source.split(/\\lor(?![a-zA-Z])|\\vee(?![a-zA-Z])|\\text\{\s*או\s*\}/);
  if (choices.length > 1) {
    const all = choices.map((s) => readRows(s.replace(/^(?:\\ |\s)+|(?:\\ |\s|\\)+$/g, "")));
    if (all.some((x) => x.v !== all[0].v)) throw new NoWay("כל התחומים צריכים להיות של אותו משתנה");
    return { v: all[0].v, rows: [{ name: source, pieces: combine(all.map((x) => ({ name: "", pieces: combine(x.rows, "and") })), "or") }] };
  }
  const both = /\\ne/.test(source) ? source.split(/,\s*(?:\\ )?/) : [source];
  if (both.length > 1) {
    const all = both.map(readRows);
    return { v: all[0].v, rows: [{ name: source, pieces: combine(all.flatMap((x) => x.rows), "and") }] };
  }
  const not = /^([\s\S]*?)\\(?:neq|ne)(?![a-zA-Z])([\s\S]*)$/.exec(source);
  if (not) {
    const e = readExercise(`${not[1]}=${not[2]}`);
    if (e.kind !== "equation") throw new NoWay("לא הצלחתי לקרוא את התנאי");
    return { v: e.v, rows: [equal(e.L, e.R, e.v, true, source)] };
  }
  const e = readExercise(source);
  switch (e.kind) {
    case "equation":
      if (definitionParts(source)) break;
      return { v: e.v, rows: [equal(e.L, e.R, e.v, false, source)] };
    case "inequality":
      return { v: e.v, rows: [solved([e], e.v, source)] };
    case "together":
      return { v: e.v, rows: e.chain ? [solved(e.list, e.v, source)] : e.list.map((p) => solved([p], e.v, `${tex(p.L)}${p.rel}${tex(p.R)}`)) };
    case "function": {
      if (!hasVariable(e.f)) throw new NoWay("אין כאן נעלם");
      const list = conditions(e.f);
      return { v: e.v, domain: true, rows: list.length ? list.map((c) => ofCondition(c, e.v)) : [{ name: `${e.v}\\in\\mathbb{R}`, pieces: [{ from: null, to: null }] }] };
    }
  }
  throw new NoWay("כאן כותבים אי־שוויון, תנאי כמו $x\\ne 2$ או פונקציה");
}

/** Everything that was typed, one above the other. */
export function readAll(lines: readonly string[]): { v: string; rows: Row[]; domain: boolean } {
  const all = lines.filter((s) => s.trim()).map(readRows);
  if (!all.length) return readRows("") as never;
  if (all.some((x) => x.v !== all[0].v)) throw new NoWay(`כל השורות צריכות להיות עם אותו משתנה. כאן יש ${[...new Set(all.map((x) => `$${x.v}$`))].join(" וגם ")}`);
  const rows = all.flatMap((x) => x.rows);
  if (rows.length > LIMIT) throw new NoWay(`אפשר להציג עד ${LIMIT} תחומים, וכאן יש ${rows.length}`);
  return { v: all[0].v, rows, domain: all.some((x) => x.domain) };
}

// ---------- changing by hand ----------

/** The places of a row that can be dragged. A hole such as x ≠ 2 is one place that belongs to two pieces. */
export interface Knob {
  value: number;
  tex: string;
  closed: boolean;
  /** Which ends it moves: [piece, 0 for the left end or 1 for the right one]. */
  ends: [number, 0 | 1][];
}
export function knobs(row: Row): Knob[] {
  const out: Knob[] = [];
  row.pieces.forEach((p, i) =>
    ([p.from, p.to] as const).forEach((e, side) => {
      if (!e) return;
      const last = out[out.length - 1];
      if (last && Math.abs(last.value - e.value) < 1e-9) last.ends.push([i, side as 0 | 1]);
      else out.push({ value: e.value, tex: e.tex, closed: e.closed, ends: [[i, side as 0 | 1]] });
    }),
  );
  return out;
}

const renamed = (row: Row, v: string): Row => ({ ...row, name: writeSet(row.pieces, v) });

/** Moves one place of a row, and keeps it between its neighbours. */
export function moveKnob(row: Row, index: number, to: number, step: number, v: string): Row {
  const all = knobs(row);
  const k = all[index];
  if (!k) return row;
  const low = index ? all[index - 1].value + step : -Infinity;
  const high = index + 1 < all.length ? all[index + 1].value - step : Infinity;
  const value = Number(Math.min(high, Math.max(low, Math.round(to / step) * step)).toPrecision(10)) + 0;
  if (Math.abs(value - k.value) < 1e-9) return row;
  const pieces = row.pieces.map((p) => ({ ...p }));
  for (const [i, side] of k.ends) {
    const end = side ? pieces[i].to! : pieces[i].from!;
    pieces[i][side ? "to" : "from"] = { ...end, value, tex: String(value) };
  }
  return renamed({ ...row, pieces }, v);
}

/** Fills an empty circle, or empties a full one. */
export function switchKnob(row: Row, index: number, v: string): Row {
  const k = knobs(row)[index];
  if (!k) return row;
  const pieces = row.pieces.map((p) => ({ ...p }));
  if (k.ends.length === 1) {
    const [i, side] = k.ends[0];
    const key = side ? "to" : "from";
    pieces[i][key] = { ...pieces[i][key]!, closed: !k.closed };
  } else if (k.ends[0][0] !== k.ends[1][0]) {
    // the hole between two pieces is filled, and they become one
    const [i, j] = [k.ends[0][0], k.ends[1][0]];
    pieces.splice(i, 2, { from: pieces[i].from, to: pieces[j].to });
  }
  return renamed({ ...row, pieces }, v);
}

/** The part of the axis that shows every end, with room on both sides. */
export function frameOf(rows: readonly Row[]): { left: number; right: number } {
  const xs = rows.flatMap((r) => knobs(r).map((k) => k.value));
  if (!xs.length) return { left: -5, right: 5 };
  const [low, high] = [Math.min(...xs), Math.max(...xs)];
  const pad = Math.max(2, (high - low) * 0.35);
  return { left: Math.floor(low - pad), right: Math.ceil(high + pad) };
}
