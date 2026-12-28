import { nice } from "../draw/nice";
import type { Env } from "../investigate/expr";
import { behaviour, type Behaviour } from "../letters/study";
import { pickExample, type Example } from "./examples";
import { axes, clipped, curve, niceStep, planeOf, rounded, type Box } from "./plane";
import { dot, formula, INK, line, rect, text } from "./svg";
import type { Handle, Sim } from "./types";

/**
 * A function with up to four letters. One letter is dragged along an axis that is divided into cases, or two at once on
 * a map; the others have sliders. The cases are the ones of the investigation tool: two values are in one case when
 * everything that the investigation says about them is the same.
 */
type State = {
  latex: string;
  p1: number; p2: number; p3: number; p4: number;
  /** The letters that are dragged: "a", or "a,b" for the map. */
  on: string;
  range: string; size: string; family: boolean;
};
const PENS = ["#4dabf7", "#ffa94d", "#69db7c", "#b197fc", "#ff8787", "#ffd43b", "#38d9a9", "#f783ac", "#a9a29d", "#74c0fc"];
const EMPTY = "#ced4da";

const models = new Map<string, Behaviour>();
const modelOf = (latex: string): Behaviour => { let m = models.get(latex); if (!m) models.set(latex, (m = behaviour(latex))); return m; };
const KEYS = ["p1", "p2", "p3", "p4"] as const;
const envOf = (m: Behaviour, s: State): Env => Object.fromEntries(m.letters.map((l, i) => [l, s[KEYS[i]]]));
const keyOf = (m: Behaviour, letter: string) => KEYS[m.letters.indexOf(letter)];
/** The dragged letters. A state of another function may name letters that aren't in this one. */
const dragged = (m: Behaviour, s: State): string[] => { const list = s.on.split(",").filter((l) => m.letters.includes(l)).slice(0, 2); return list.length ? list : [m.letters[0]]; };
const reach = (s: State) => Number(s.range) || 5;

/** The last results only: a map takes a tenth of a second, and it's needed on every frame. */
function kept<T>(store: Map<string, T>, key: string, make: () => T): T {
  let out = store.get(key);
  if (out === undefined) { out = make(); if (store.size > 40) store.delete(store.keys().next().value!); store.set(key, out); }
  return out;
}

export interface Cases { spans: { a: number; b: number; sign: string | null }[]; /** Values that are a case of their own, or only a border. */ marks: { at: number; text: string; own: string | null; special: boolean }[] }
const axisStore = new Map<string, Cases>();
/** The axis of one letter, divided into cases. */
export function casesOn(m: Behaviour, letter: string, env: Env, R: number): Cases {
  const others = m.letters.filter((l) => l !== letter).map((l) => env[l]).join(",");
  return kept(axisStore, `${m.formula}|${letter}|${others}|${R}`, () => {
    const sign = (x: number) => m.signature({ ...env, [letter]: x });
    const N = Math.max(160, 16 * R); // borders that are close are found in a wide range too
    const xs = Array.from({ length: N }, (_, i) => -R + (2 * R * (i + 0.5017)) / N);
    const spans: Cases["spans"] = [];
    const marks: Cases["marks"] = [];
    let from = -R;
    let before = sign(xs[0]);
    for (let i = 1; i < N; i++) {
      const now = sign(xs[i]);
      if (now === before) continue;
      let [a, b] = [xs[i - 1], xs[i]];
      for (let k = 0; k < 40; k++) { const c = (a + b) / 2; if (sign(c) === before) a = c; else b = c; }
      let at = (a + b) / 2;
      // the borders are found with numbers: a simple value beside one is the border itself
      const whole = Math.round(at * 24) / 24;
      if (Math.abs(whole - at) < 2e-3 && sign(whole - 2e-3) === before && sign(whole + 2e-3) === now) at = whole;
      const simple = Math.abs(at) < 1e-9 ? { exact: true, text: "0", value: 0 } : { ...nice(Number(at.toPrecision(9))), value: at };
      const own = sign(at);
      spans.push({ a: from, b: at, sign: before });
      marks.push({ at, text: simple.exact ? simple.text : rounded(at, 2), own, special: own !== before && own !== now });
      from = at;
      before = now;
    }
    spans.push({ a: from, b: R, sign: before });
    // one value in the middle of a case, such as a hole where two factors cancel
    const known = marks.map((q) => q.at);
    for (const x of new Set(Array.from({ length: 4 * R + 1 }, (_, i) => -R + i / 2))) {
      if (known.some((k) => Math.abs(k - x) < 1e-6)) continue;
      const span = spans.find((q) => x > q.a && x < q.b);
      if (!span) continue;
      const own = sign(x);
      if (own !== span.sign) marks.push({ at: x, text: String(x), own, special: true });
    }
    marks.sort((a, b) => a.at - b.at);
    return { spans, marks };
  });
}

type Cell = { x: number; y: number; w: number; sign: string | null };
const mapStore = new Map<string, Cell[]>();
const FINE = 60;
/** Two letters at once. Cells beside a border are divided again. */
function mapOf(m: Behaviour, [p, q]: string[], env: Env, R: number): Cell[] {
  const others = m.letters.filter((l) => l !== p && l !== q).map((l) => env[l]).join(",");
  return kept(mapStore, `${m.formula}|${p},${q}|${others}|${R}`, () => {
    const N = FINE / 2;
    const value = (i: number, n: number) => -R + (2 * R * (i + 0.5031)) / n;
    const coarse = Array.from({ length: N }, (_, j) => Array.from({ length: N }, (_, i) => m.signature({ ...env, [p]: value(i, N), [q]: value(j, N) })));
    const fine = (i: number, j: number) => {
      const [ci, cj] = [i >> 1, j >> 1];
      const own = coarse[cj][ci];
      const alone = [[-1, 0], [1, 0], [0, -1], [0, 1]].every(([a, b]) => (coarse[cj + b]?.[ci + a] ?? own) === own);
      return alone ? own : m.signature({ ...env, [p]: value(i, FINE), [q]: value(j, FINE) });
    };
    const out: Cell[] = [];
    for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
      const sign = fine(i, j);
      const last = out[out.length - 1];
      if (last && last.y === j && last.sign === sign) last.w++; else out.push({ x: i, y: j, w: 1, sign });
    }
    return out;
  });
}

/** What the graph looks like, in a few words. */
export function describeCase(m: Behaviour, env: Env): { label: string; value: string }[] {
  if (m.signature(env) === null) return [{ label: "הפונקציה", value: "קבועה, או שאינה מוגדרת" }];
  const { cuts, zeros, extremes } = m.points(env);
  const at = (x: number) => rounded(x, 2);
  const list = (kind: boolean) => extremes.filter((e) => e.max === kind).map((e) => `(${at(e.x).replace("≈ ", "")}, ${at(e.y).replace("≈ ", "")})`).join(", ") || "אין";
  const inside = m.defined(env);
  // without an extremum it only rises, or only falls, on every part of its domain
  const f = m.value(env);
  const steps = Array.from({ length: 200 }, (_, i) => -20.03 + i * 0.2).filter((x) => inside(x) && inside(x + 1e-4) && !cuts.some((c) => c >= x && c <= x + 1e-4)).map((x) => Math.sign(f(x + 1e-4) - f(x))).filter(Boolean);
  const way = extremes.length || !steps.length ? "" : steps.every((d) => d > 0) ? "עולה" : steps.every((d) => d < 0) ? "יורדת" : "";
  const holes = cuts.filter((c) => inside(c - 1e-4) && inside(c + 1e-4));
  return [
    ...(way ? [{ label: "הפונקציה", value: `${way}${cuts.length ? " בכל חלק של התחום" : " בכל התחום"}` }] : []),
    { label: "מקסימום", value: list(true) },
    { label: "מינימום", value: list(false) },
    { label: "חיתוך עם ציר x", value: [...new Set(zeros.map((z) => `x ${at(z).startsWith("≈") ? "" : "= "}${at(z)}`))].join(", ") || "אין" },
    ...(cuts.length ? [{ label: "מחוץ לתחום ההגדרה", value: holes.length === cuts.length ? cuts.map((c) => `x ${at(c).startsWith("≈") ? "" : "= "}${at(c)}`).join(", ") : `הגבולות: ${cuts.map((c) => at(c)).join(", ")}` }] : []),
  ];
}

const EXAMPLES: Example<State>[] = [
  { title: "x³ - 3ax", state: { latex: "f(x)=x^3-3ax", on: "a", p1: 1, range: "5", size: "4" } },
  { title: "x² - 2ax + 4", state: { latex: "f(x)=x^2-2ax+4", on: "a", p1: 3, range: "5", size: "8" } },
  { title: "x⁴ - 2ax²", state: { latex: "f(x)=x^4-2ax^2", on: "a", p1: 1.5, range: "5", size: "4" } },
  { title: "x / (x² + a)", state: { latex: "f(x)=\\frac{x}{x^2+a}", on: "a", p1: 1, range: "5", size: "4" } },
  { title: "(x² + a) / (x - 1)", state: { latex: "f(x)=\\frac{x^2+a}{x-1}", on: "a", p1: 1, range: "5", size: "8" } },
  { title: "x · e^(ax)", state: { latex: "f(x)=xe^{ax}", on: "a", p1: 1, range: "5", size: "4" } },
  { title: "x - a·ln x", state: { latex: "f(x)=x-a\\ln x", on: "a", p1: 2, range: "5", size: "8" } },
  { title: "x³ + ax² + bx (מפה)", state: { latex: "f(x)=x^3+ax^2+bx", on: "a,b", p1: 1, p2: -2, range: "5", size: "4" } },
  { title: "(x + a) / (x + b) (מפה)", state: { latex: "f(x)=\\frac{x+a}{x+b}", on: "a,b", p1: 2, p2: -1, range: "5", size: "8" } },
  { title: "(ax + b) / (cx + d), ארבע אותיות", state: { latex: "f(x)=\\frac{ax+b}{cx+d}", on: "a,b", p1: 2, p2: 1, p3: 1, p4: -1, range: "5", size: "8" } },
];
const held = (v: number, R: number) => Math.min(R, Math.max(-R, Math.round(v * (R > 5 ? 4 : 10)) / (R > 5 ? 4 : 10))) || 0;
const AXIS = { x: 40, y: 334, w: 560 };
const MAP = { x: 398, y: 40, side: 222 };
const RANGES = [["3", "3- עד 3"], ["5", "5- עד 5"], ["10", "10- עד 10"]] as const;
const SIZES = [["4", "4- עד 4"], ["8", "8- עד 8"], ["15", "15- עד 15"], ["30", "30- עד 30"]] as const;

export const parametersSim: Sim<State> = {
  id: "parameters",
  title: "פרמטרים ומקרים",
  about: "גוררים את הפרמטר על ציר שמחולק למקרים, או שני פרמטרים על מפה, ורואים מתי צורת הגרף משתנה",
  play: "מעביר את הפרמטר על כל הציר",
  initial: { latex: "f(x)=x^3-3ax", p1: 1, p2: 1, p3: 1, p4: 1, on: "a", range: "5", size: "4", family: false },
  draw(s) {
    const m = modelOf(s.latex);
    const [p, q] = dragged(m, s);
    const R = reach(s);
    const X = Number(s.size) || 4;
    const env = envOf(m, s);
    const box: Box = q ? { x: 24, y: 40, w: 340, h: 316 } : { x: 24, y: 36, w: 592, h: 250 };
    const g = planeOf(-X * 1.07, X * 1.07, -X * 1.07, X * 1.07, box);
    const now = m.signature(env);
    const out: string[] = [];
    const colors = new Map<string | null, string>([[null, EMPTY]]);
    const paint = (sign: string | null) => { let c = colors.get(sign); if (!c) colors.set(sign, (c = PENS[(colors.size - 1) % PENS.length])); return c; };
    const handles: Handle[] = [];
    let place = "";
    const tell = (l: string) => `${l} = ${rounded(env[l], 2)}`;

    if (q) {
      const U = MAP.side / FINE;
      const cells = mapOf(m, [p, q], env, R);
      out.push('<g shape-rendering="crispEdges">');
      cells.forEach((c) => out.push(rect(MAP.x + c.x * U, MAP.y + MAP.side - (c.y + 1) * U, c.w * U + 0.4, U + 0.4, { color: "none", fill: paint(c.sign), opacity: 0.75 })));
      out.push("</g>");
      const [px, py] = [MAP.x + ((env[p] + R) / (2 * R)) * MAP.side, MAP.y + ((R - env[q]) / (2 * R)) * MAP.side];
      out.push(line([MAP.x, MAP.y + MAP.side / 2], [MAP.x + MAP.side, MAP.y + MAP.side / 2], { color: INK.soft, width: 1.2 }), line([MAP.x + MAP.side / 2, MAP.y], [MAP.x + MAP.side / 2, MAP.y + MAP.side], { color: INK.soft, width: 1.2 }), rect(MAP.x, MAP.y, MAP.side, MAP.side, { color: INK.line, width: 1.5 }));
      out.push(text(MAP.x + MAP.side - 12, MAP.y + MAP.side / 2 + 14, p, { size: 18, bold: true }), text(MAP.x + MAP.side / 2 + 14, MAP.y + 12, q, { size: 18, bold: true }));
      for (const [v, x, y] of [[-R, 12, MAP.side + 14], [R, MAP.side - 10, MAP.side + 14]] as const) out.push(text(MAP.x + x, MAP.y + y, String(v), { size: 13, color: INK.soft }));
      out.push(line([px, MAP.y + MAP.side], [px, py], { color: INK.line, dashed: true, width: 1 }), line([MAP.x, py], [px, py], { color: INK.line, dashed: true, width: 1 }));
      handles.push({ id: "both", label: `הערכים של ${p} ו-${q}`, x: px, y: py, color: INK.red });
      const at = cells.find((c) => c.y === Math.min(FINE - 1, Math.floor(((env[q] + R) / (2 * R)) * FINE)) && Math.min(FINE - 1, Math.floor(((env[p] + R) / (2 * R)) * FINE)) - c.x < c.w && Math.floor(((env[p] + R) / (2 * R)) * FINE) >= c.x);
      if (at && at.sign !== now) place = "הנקודה על הגבול בין מקרים";
      out.push(text(MAP.x + MAP.side / 2, 322, `${tell(p)},  ${tell(q)}`, { size: 17, bold: true }));
      const rest = m.letters.filter((l) => l !== p && l !== q);
      if (rest.length) out.push(text(MAP.x + MAP.side / 2, 346, rest.map(tell).join(",  "), { size: 15, color: INK.soft }));
    } else {
      const { spans, marks } = casesOn(m, p, env, R);
      const at = (v: number) => AXIS.x + ((v + R) / (2 * R)) * AXIS.w;
      spans.forEach((c) => out.push(rect(at(c.a), AXIS.y - 9, at(c.b) - at(c.a), 18, { color: "none", fill: paint(c.sign), opacity: 0.75 })));
      const step = niceStep(2 * R, 10);
      for (let k = Math.ceil(-R / step); k * step <= R; k++) if (!marks.some((q) => Math.abs(at(q.at) - at(k * step)) < 26)) out.push(line([at(k * step), AXIS.y + 9], [at(k * step), AXIS.y + 14], { color: INK.soft, width: 1 }), text(at(k * step), AXIS.y + 24, String(Number((k * step).toFixed(2))), { size: 13, color: INK.soft }));
      marks.forEach((q) => { out.push(q.special ? dot([at(q.at), AXIS.y], INK.line, 4) : line([at(q.at), AXIS.y - 13], [at(q.at), AXIS.y + 13], { width: 2 })); out.push(text(at(q.at), AXIS.y + 25, q.text.replace("≈ ", ""), { size: 15, bold: true })); });
      out.push(line([AXIS.x, AXIS.y + 9], [AXIS.x + AXIS.w, AXIS.y + 9], { color: INK.line, width: 1.5 }), text(AXIS.x + AXIS.w + 18, AXIS.y, p, { size: 20, bold: true }));
      handles.push({ id: "one", label: `הערך של ${p}`, x: at(Math.min(R, Math.max(-R, env[p]))), y: AXIS.y, color: INK.red });
      const mark = marks.find((q) => Math.abs(q.at - env[p]) < 1e-6);
      const span = spans.find((c) => env[p] >= c.a && env[p] <= c.b);
      const name = (v: number) => marks.find((q) => q.at === v)?.text ?? null;
      place = mark && mark.own !== null && mark.special ? `${p} = ${mark.text}, מקרה בפני עצמו` : mark ? `${p} = ${mark.text}` : span ? [name(span.a) === null ? "" : `${name(span.a)} < `, p, name(span.b) === null ? "" : ` < ${name(span.b)}`].join("").replace(/^(\S+(?: \S+)?) < (\w)$/, "$2 > $1") || p : "";
      if (place === p) place = `כל ערך של ${p} בטווח`;
      out.push(text(616, 18, m.letters.map(tell).join(",   "), { size: 17, bold: true, anchor: "end" }));
    }

    // the graph
    const f = m.value(env);
    const inside = m.defined(env);
    const shown = (h: (x: number) => number, ok: (x: number) => boolean) => (x: number) => (ok(x) ? h(x) : NaN);
    const ghosts = s.family ? Array.from({ length: 9 }, (_, i) => { const e = { ...env, [p]: -R + (2 * R * i) / 8 }; return curve(shown(m.value(e), m.defined(e)), g, "#ced4da").replace('stroke-width="3"', 'stroke-width="1.5"'); }).join("") : "";
    const pen = now === null ? INK.soft : INK.blue;
    const { cuts, zeros, extremes } = now === null ? { cuts: [], zeros: [], extremes: [] } : m.points(env);
    out.push(clipped([
      axes(g), ghosts,
      ...cuts.map((c) => (Math.abs(f(c + 1e-5)) > 1e3 || Math.abs(f(c - 1e-5)) > 1e3 ? line([g.X(c), box.y], [g.X(c), box.y + box.h], { color: INK.orange, dashed: true, width: 1.6 }) : "")),
      curve(shown(f, inside), g, pen),
      ...zeros.map((x) => dot([g.X(x), g.Y(0)], INK.green, 4.5)),
      ...extremes.map((e) => dot([g.X(e.x), g.Y(e.y)], INK.red)),
    ].join(""), { x: box.x, y: box.y, w: box.w, h: box.h }));
    // a point that is missing from the graph
    for (const c of cuts) { const y = (f(c + 1e-5) + f(c - 1e-5)) / 2; if (Math.abs(f(c + 1e-5) - f(c - 1e-5)) < 1e-2 && Math.abs(y) < X) out.push(`<circle cx="${g.X(c).toFixed(1)}" cy="${g.Y(y).toFixed(1)}" r="5" fill="#ffffff" stroke="${INK.blue}" stroke-width="2"/>`); }
    out.push(formula(28, 7, `${m.head}=${m.formula}`.replace(/\\frac/g, "\\tfrac"), INK.line, 18));
    return {
      svg: out.join(""),
      handles,
      facts: [
        ...(place ? [{ id: "case", label: "המקרה", value: place }] : []),
        ...describeCase(m, env).map((d, i) => ({ id: `d${i}`, ...d })),
      ],
    };
  },
  controls(s) {
    const own = pickExample(s, EXAMPLES, ["latex"]);
    let m: Behaviour;
    try { m = modelOf(s.latex); } catch { return [own, { kind: "text", label: "הפונקציה", value: s.latex, set: (latex) => ({ ...s, latex }) }]; }
    const [p, q] = dragged(m, s);
    const pairs = m.letters.flatMap((a, i) => m.letters.slice(i + 1).map((b) => `${a},${b}`));
    const R = reach(s);
    return [
      own,
      ...(m.letters.length > 1 ? [{ kind: "choice" as const, label: "מה גוררים", value: q ? `${p},${q}` : p, options: [...m.letters.map((l) => [l, `${l} על ציר`] as const), ...pairs.map((t) => [t, `${t.replace(",", " ו-")} על מפה`] as const)], set: (on: string) => ({ ...s, on }) }] : []),
      ...m.letters.filter((l) => l !== p && l !== q).map((l) => ({ kind: "slider" as const, label: `הערך של ${l}`, value: s[keyOf(m, l)], text: rounded(s[keyOf(m, l)], 2), min: -R, max: R, step: 0.5, set: (v: number) => ({ ...s, [keyOf(m, l)]: v }) })),
      { kind: "choice", label: "הטווח של הפרמטר", value: s.range, options: RANGES, set: (range) => ({ ...s, range }) },
      { kind: "choice", label: "הצירים של הגרף", value: s.size, options: SIZES, set: (size) => ({ ...s, size }) },
      { kind: "check", label: `הצג את הגרפים לערכים שונים של ${p}`, value: s.family, set: (family) => ({ ...s, family }) },
    ];
  },
  drag(s, id, x, y) {
    const m = modelOf(s.latex);
    const [p, q] = dragged(m, s);
    const R = reach(s);
    if (id === "both" && q) return { ...s, [keyOf(m, p)]: held(((x - MAP.x) / MAP.side) * 2 * R - R, R), [keyOf(m, q)]: held(R - ((y - MAP.y) / MAP.side) * 2 * R, R) };
    const v = ((x - AXIS.x) / AXIS.w) * 2 * R - R;
    // a border such as √12 can be reached too
    const mark = casesOn(m, p, envOf(m, s), R).marks.find((k) => Math.abs(k.at - v) < R / 60);
    return { ...s, [keyOf(m, p)]: mark ? mark.at : held(v, R) };
  },
  start(s) { const m = modelOf(s.latex); const k = keyOf(m, dragged(m, s)[0]); return s[k] >= reach(s) - 1e-9 ? { ...s, [k]: -reach(s) } : s; },
  step(s, dt) {
    const m = modelOf(s.latex);
    const k = keyOf(m, dragged(m, s)[0]);
    const R = reach(s);
    const v = s[k] + (dt * 2 * R) / 12;
    return v >= R ? { state: { ...s, [k]: R }, done: true } : { state: { ...s, [k]: v }, done: false };
  },
};

/** The simulation of the teacher's own function, with letters that give a graph and a window that shows it. */
export function ownParameters(latex: string): State {
  const m = modelOf(latex);
  if (!m.letters.length) throw new Error("צריך לפחות אות אחת מלבד המשתנה, למשל f(x)=x^3-3ax");
  const tries = [[1, 1, 1, 1], [2, 1, 1, -1], [1, 2, 1, 1], [-1, 1, 1, 1], [2, -1, 3, 1]];
  const env = (t: number[]): Env => Object.fromEntries(m.letters.map((l, i) => [l, t[i]]));
  const start = tries.find((t) => m.signature(env(t)) !== null) ?? tries[0];
  const { zeros, extremes, cuts } = m.signature(env(start)) === null ? { zeros: [], extremes: [], cuts: [] } : m.points(env(start));
  const far = Math.max(0, ...zeros.map(Math.abs), ...cuts.map(Math.abs), ...extremes.flatMap((e) => [Math.abs(e.x), Math.abs(e.y)]));
  const size = SIZES.find(([v]) => Number(v) >= far * 1.1)?.[0] ?? "30";
  return { ...parametersSim.initial, latex, on: m.letters[0], p1: start[0], p2: start[1], p3: start[2], p4: start[3], size };
}
