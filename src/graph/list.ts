import { graphExpressions, mergeExpressions, palette } from "./fromLatex";
import type { GraphSeed } from "./seed";

/** A row in the state that Desmos saves. */
export interface DesmosItem {
  type?: string;
  id?: string;
  latex?: string;
  color?: string;
  label?: string;
  showLabel?: boolean;
  slider?: { min?: string; max?: string; step?: string };
}

/** A function in the panel. `source` is what the graph has now: a row that wasn't touched goes back exactly as it was. */
export interface Row {
  id: string;
  latex: string;
  source?: string;
  color?: string;
}
export interface Slider {
  id?: string;
  name: string;
  value: string;
  min: string;
  max: string;
  step?: string;
  /** What the graph had when it was read. The slider may have moved since, so only a change made here is sent. */
  was?: string;
}
export const fingerprint = (s: Slider) => [s.value, s.min, s.max].join("|");
export interface FunctionList {
  rows: Row[];
  sliders: Slider[];
  /** Rows of the graph that the panel started with, to know what was deleted. */
  from: string[];
}

/** How the id of a point begins: one that "נקודות חשובות" shows, and one that came from a table of values. */
export const KEY_POINT = "point:";
export const TABLE_POINT = "table:";
/** What we put on the graph beside its functions: a point, or a tangent. */
const isMark = (id = "") => id.startsWith(KEY_POINT) || id.startsWith(TABLE_POINT) || id.startsWith("tangent:");

const PARAMETER = /^\s*([a-wzA-Z]|\\[a-zA-Z]+)(_\{\w+\})?\s*=\s*(-?\d*\.?\d+)\s*$/;
export const newRow = (latex = "", color?: string): Row => ({ id: `fn-${crypto.randomUUID()}`, latex, ...(color ? { color } : {}) });

/** What the panel shows for a graph that is already on the board. */
export function listOf(items: readonly DesmosItem[]): FunctionList {
  const rows: Row[] = [];
  const sliders: Slider[] = [];
  for (const e of items) {
    if ((e.type ?? "expression") !== "expression" || !e.id || isMark(e.id) || !e.latex?.trim()) continue;
    const m = PARAMETER.exec(e.latex);
    if (m) {
      const s: Slider = { id: e.id, name: m[1] + (m[2] ?? ""), value: m[3], min: e.slider?.min || "-10", max: e.slider?.max || "10", ...(e.slider?.step ? { step: e.slider.step } : {}) };
      sliders.push({ ...s, was: fingerprint(s) });
    }
    else rows.push({ id: e.id, latex: e.latex, source: e.latex, ...(e.color ? { color: e.color } : {}) });
  }
  return { rows, sliders, from: rows.map((r) => r.id) };
}

/** Is the letter used in one of the rows? */
function uses(rows: readonly Row[], name: string): boolean {
  if (name.length > 1) return rows.some((r) => r.latex.includes(name));
  return rows.some((r) => r.latex.replace(/\\[a-zA-Z]+/g, " ").includes(name));
}

const number = (raw: string, what: string) => {
  const v = Number(raw);
  if (!raw.trim() || !Number.isFinite(v)) throw new Error(`צריך לכתוב מספר ב${what}`);
  return v;
};

/** Everything the graph needs, with a slider for every letter. Throws a message in Hebrew that says which row can't be drawn. */
export function toSeed({ rows, sliders, from }: FunctionList): { seed: GraphSeed; sliders: Slider[] } {
  const filled = rows.filter((r) => r.latex.trim());
  const needed: string[] = [];
  let expressions: GraphSeed["expressions"] = [];
  filled.forEach((row, i) => {
    if (row.latex === row.source) return void expressions.push({ id: row.id, latex: row.latex, ...(row.color ? { color: row.color } : {}) });
    if (PARAMETER.test(row.latex)) throw new Error(`בשורה ${i + 1} יש רק ערך של אות. את הערכים קובעים במחוונים שמתחת לפונקציות`);
    let drawn;
    try {
      drawn = graphExpressions(row.latex);
    } catch {
      throw new Error(`את שורה ${i + 1} אי אפשר להציג בגרף. אפשר לכתוב פונקציה, משוואה או נקודה`);
    }
    const own = drawn.filter((e) => !PARAMETER.test(e.latex));
    needed.push(...drawn.filter((e) => PARAMETER.test(e.latex)).map((e) => PARAMETER.exec(e.latex)!.slice(1, 3).filter(Boolean).join("")));
    // no second f, compared with the rows above and with the untouched ones below
    const others = [...expressions.map((e) => e.latex), ...filled.slice(i + 1).filter((r) => r.latex === r.source).map((r) => r.latex)];
    own.forEach((e, k) => {
      const [next] = mergeExpressions(others.filter((l) => l !== e.latex), [e]);
      if (next) expressions.push({ ...next, id: k ? `${row.id}-${k + 1}` : row.id, color: row.color ?? palette()[expressions.length % palette().length] });
    });
  });
  const list = sliders.filter((s) => s.id || needed.includes(s.name) || uses(filled, s.name));
  for (const name of new Set(needed)) if (!list.some((s) => s.name === name)) list.push({ name, value: "1", min: "-10", max: "10" });
  expressions = [
    ...expressions,
    ...list.filter((s) => !s.id || s.was !== fingerprint(s)).map((s) => {
      const [value, min, max] = [number(s.value, `ערך של ${s.name}`), number(s.min, `מינימום של ${s.name}`), number(s.max, `מקסימום של ${s.name}`)];
      if (!(min < max)) throw new Error(`הטווח של ${s.name} ריק: המינימום צריך להיות קטן מהמקסימום`);
      return { id: s.id ?? `slider-${s.name.replace(/\W/g, "")}`, latex: `${s.name}=${value}`, slider: { min, max, ...(s.step ? { step: Number(s.step) } : {}) } };
    }),
  ];
  const left = new Set(expressions.map((e) => e.id));
  const removed = from.filter((id) => !left.has(id));
  return { seed: { expressions, ...(removed.length ? { removed } : {}) }, sliders: list };
}
