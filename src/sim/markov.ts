import { toNumber, type Rat } from "../linalg/field";
import { classesOf, inDecimals, isLine, plain, readChain, stationaryOf, type Chain } from "../markov/chain";
import { layoutOf, type Box, type Layout } from "../markov/picture";
import { pickExample, type Example } from "./examples";
import { niceStep } from "./plane";
import { circle, dot, INK, line, ltr, poly, rect, text, type P } from "./svg";
import { random } from "./trials";
import type { Sim } from "./types";

/** A walk on a chain. `P`: the rows of the matrix, divided by ";". `count` may be a fraction while playing. */
type State = { P: string; names: string; mode: string; start: number; count: number; seed: number };

const MOST = 2000;
const LAW = 24;
const EXAMPLES: Example<State>[] = [
  { title: "מזג אוויר", state: { P: "0.8 0.2; 0.4 0.6", names: "שמש, גשם" } },
  { title: "שלושה מצבים", state: { P: "1/2 1/3 1/6; 1/4 1/2 1/4; 1/3 1/3 1/3", names: "" } },
  { title: "הילוך עם קירות", state: { P: "0 1 0 0 0; 1/2 0 1/2 0 0; 0 1/2 0 1/2 0; 0 0 1/2 0 1/2; 0 0 0 1 0", names: "0,1,2,3,4" } },
  { title: "הילוך שנוטה שמאלה", state: { P: "2/3 1/3 0 0; 2/3 0 1/3 0; 0 2/3 0 1/3; 0 0 2/3 1/3", names: "0,1,2,3" } },
  { title: "מחזור 3", state: { P: "0 1 0; 0 0 1; 1 0 0", names: "" } },
  { title: "מצבים חולפים", state: { P: "1/2 1/2 0 0; 1/4 1/4 1/2 0; 0 0 1/2 1/2; 0 0 1/4 3/4", names: "" } },
  { title: "שני מצבים סופגים", state: { P: "1 0 0 0; 1/2 0 1/2 0; 0 1/2 0 1/2; 0 0 0 1", names: "" } },
];

interface Known { c: Chain; M: number[][]; pi: number[] | null; exact: Rat[] | null; period: number; closed: number; across: boolean; graph: Box; bars: Box; layout: Layout }
const known = new Map<string, Known>();
function chainOf(P: string, names: string): Known {
  const key = `${P}|${names}`;
  let k = known.get(key);
  if (!k) {
    const rows = P.split(/[;\n]/).map((r) => r.trim()).filter(Boolean).map((r) => r.split(/[\s,]+/));
    if (rows.length > 6) throw new Error("ההדמיה מתאימה לשרשרת עד 6 מצבים");
    const c = readChain(rows, names);
    const closed = classesOf(c.P).filter((x) => !x.exit);
    const exact = closed.length === 1 ? stationaryOf(c.P, closed[0].states) : null;
    const across = isLine(c.P) && c.P.length > 2;
    const graph = across ? { x: 20, y: 0, w: 600, h: 176 } : { x: 0, y: 22, w: 330, h: 350 };
    k = {
      c, exact, across, graph, closed: closed.length, period: closed.length === 1 ? closed[0].period : 1,
      M: c.P.map((r) => r.map(toNumber)), pi: exact && exact.map(toNumber), layout: layoutOf(c, graph),
      bars: across ? { x: 60, y: 208, w: 520, h: 132 } : { x: 376, y: 66, w: 248, h: 264 },
    };
    if (known.size > 30) known.clear();
    known.set(key, k);
  }
  return k;
}
const startOf = (s: State, n: number) => Math.min(n, Math.max(1, Math.round(s.start))) - 1;

let kept: { key: string; path: number[] } | null = null;
/** The whole walk. The same state always gives the same one. */
export function walkOf(s: State): number[] {
  const { M } = chainOf(s.P, s.names);
  const key = [s.P, s.start, s.seed].join("|");
  if (kept?.key !== key) {
    const next = random(s.seed);
    const path = [startOf(s, M.length)];
    for (let i = 0; i <= MOST; i++) {
      let u = next();
      const row = M[path[i]];
      let j = row.findIndex((p) => (u -= p) < 0);
      if (j < 0) j = row.reduce((a, p, m) => (p > 0 ? m : a), 0);
      path.push(j);
    }
    kept = { key, path };
  }
  return kept.path;
}
/** The distribution after n steps. */
export function lawOf(s: State, n: number): number[] {
  const { M } = chainOf(s.P, s.names);
  let v = M.map((_, i) => Number(i === startOf(s, M.length)));
  for (let k = 0; k < n; k++) v = M.map((_, j) => v.reduce((a, x, i) => a + x * M[i][j], 0));
  return v;
}

const share = (v: number) => String(Number(v.toFixed(3)));
export const markovSim: Sim<State> = {
  id: "markov",
  title: "שרשרת מרקוב",
  about: "נקודה שמטיילת בין מצבים לפי מטריצת המעברים. רואים איך חלק הזמן בכל מצב, או ההתפלגות אחרי n צעדים, מתקרבים להתפלגות הסטציונרית",
  play: "עוד צעדים",
  initial: { P: "1/2 1/3 1/6; 1/4 1/2 1/4; 1/3 1/3 1/3", names: "", mode: "walk", start: 1, count: 0, seed: 1 },
  draw(s, shown) {
    const k = chainOf(s.P, s.names);
    const { c, layout, bars: box, pi } = k;
    const N = c.P.length;
    const walk = s.mode === "walk";
    const n = Math.floor(s.count + 1e-9);
    const first = startOf(s, N);
    const path = walkOf(s);
    const seen = walk ? path.slice(0, n + 1).reduce((a, i) => (a[i]++, a), Array<number>(N).fill(0)).map((x) => x / (n + 1)) : lawOf(s, n);

    // the diagram
    const now = path[n];
    const part = s.count - n;
    const moving = walk && part > 0.02 ? layout.edges.find((e) => e.from === now && e.to === path[n + 1]) : undefined;
    const from = layout.nodes[now];
    const at: P = moving ? moving.points[Math.min(moving.points.length - 1, Math.floor(part * moving.points.length))] : from;
    const here = walk ? now : first;
    const size = Math.max(...c.names.map((x) => x.length)) > 3 ? 13 : 17;
    const tip = (ps: readonly P[]) => {
      const [a, b] = [ps[Math.max(0, ps.length - 5)], ps[ps.length - 1]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const [u, v] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
      return poly([b, [b[0] - 10 * u + 5 * v, b[1] - 10 * v - 5 * u], [b[0] - 10 * u - 5 * v, b[1] - 10 * v + 5 * u]], { color: INK.soft, fill: INK.soft, width: 1 }, true);
    };
    const picture = [
      ...layout.edges.map((e) => poly(e.points, { color: e === moving ? INK.orange : INK.soft, width: e === moving ? 3 : 1.8 }) + tip(e.points)),
      ...layout.nodes.map((p, i) => circle(p, layout.r, { color: i === here ? INK.orange : INK.blue, fill: "#ffffff", width: i === here ? 4 : 2 }) + text(p[0], p[1], c.names[i], { size })),
      ...layout.edges.map((e) => text(e.label[0], e.label[1], ltr(e.text), { size: 14, color: INK.blue })),
      moving ? dot(at, INK.orange, 8) : "",
    ];

    // the bars
    const most = Math.max(...seen, ...(pi ?? []));
    const top = Math.min(1, Math.ceil(most * 1.1 * 5) / 5);
    const Y = (v: number) => box.y + box.h * (1 - v / top);
    const slot = box.w / N;
    const every = niceStep(top, k.across ? 3 : 5);
    const chart = [
      ...Array.from({ length: Math.floor(top / every + 1e-9) + 1 }, (_, i) => i * every).flatMap((v) => [
        line([box.x, Y(v)], [box.x + box.w, Y(v)], { color: v ? INK.grid : INK.soft, width: v ? 1 : 1.5 }),
        text(box.x - 8, Y(v), share(v), { size: 13, color: INK.soft, anchor: "end" }),
      ]),
      ...seen.map((v, i) => rect(box.x + slot * (i + 0.2), Y(v), slot * 0.6, box.y + box.h - Y(v), { color: INK.blue, fill: INK.blue, opacity: 0.35, width: 1.5 })
        + text(box.x + slot * (i + 0.5), box.y + box.h + 14, c.names[i], { size: 14 })
        + (N < 5 ? text(box.x + slot * (i + 0.5), box.y + box.h + 31, ltr(share(v)), { size: 13, color: INK.blue }) : "")),
      ...(pi && shown("pi") ? pi.map((v, i) => line([box.x + slot * (i + 0.1), Y(v)], [box.x + slot * (i + 0.9), Y(v)], { color: INK.red, width: 3, dashed: true })) : []),
      text(box.x + box.w, box.y - 14, walk ? "חלק הזמן בכל מצב" : "ההתפלגות של המצב", { size: 14, color: INK.blue, anchor: "end" }),
      text(box.x - 20, box.y - 14, walk ? `צעדים: ${ltr(String(n))}` : ltr(`n = ${n}`), { size: 15, bold: true, anchor: "start" }),
    ];
    return {
      svg: [...picture, ...chart].join(""),
      handles: [],
      facts: [
        { id: "pi", label: k.exact ? "ההתפלגות הסטציונרית (באדום)" : "ההתפלגות הסטציונרית", value: k.exact ? ltr(`(${k.exact.map((x) => plain(x, inDecimals(c))).join(", ")})`) : `לא יחידה: יש ${ltr(String(k.closed))} מחלקות סגורות` },
        { id: "limit", label: "ההתפלגות אחרי הרבה צעדים", value: k.closed > 1 ? "תלויה במצב ההתחלתי" : k.period > 1 ? `לא מתכנסת, כי המחזור הוא ${ltr(String(k.period))}` : "מתכנסת לסטציונרית, מכל מצב התחלתי" },
      ],
      hint: !s.count
        ? "לוחצים על מצב כדי להתחיל ממנו"
        : k.closed > 1
          ? "הסוף תלוי במצב ההתחלתי: כדאי להתחיל ממצב אחר"
          : !walk && k.period > 1
            ? `המחזור הוא ${ltr(String(k.period))}, ולכן ההתפלגות אחרי n צעדים לא מתכנסת. חלק הזמן כן`
            : undefined,
    };
  },
  controls: (s) => {
    const { c } = chainOf(s.P, s.names);
    return [
      pickExample(s, EXAMPLES.map((e) => ({ ...e, state: { ...e.state, start: 1, count: 0 } })), ["P", "names"], "שרשרת שלי"),
      { kind: "choice", label: "מה רואים", value: s.mode, options: [["walk", "הילוך אחד"], ["law", "ההתפלגות אחרי n צעדים"]], set: (mode) => ({ ...s, mode, count: 0 }) },
      { kind: "choice", label: "מתחילים ב-", value: String(startOf(s, c.P.length) + 1), options: c.names.map((x, i) => [String(i + 1), x] as const), set: (v) => ({ ...s, start: Number(v), count: 0 }) },
      s.mode === "walk"
        ? { kind: "button", label: "הילוך חדש", apply: () => ({ ...s, seed: s.seed + 1, count: 0 }) }
        : { kind: "slider", label: "n", value: Math.floor(s.count), text: String(Math.floor(s.count)), min: 0, max: LAW, step: 1, set: (count) => ({ ...s, count }) },
    ];
  },
  drag: (s) => s,
  press: (s, x, y) => {
    const { layout } = chainOf(s.P, s.names);
    const i = layout.nodes.findIndex((p) => Math.hypot(p[0] - x, p[1] - y) < layout.r + 4);
    return i < 0 ? null : { ...s, start: i + 1, count: 0 };
  },
  start: (s) => (s.count >= (s.mode === "walk" ? MOST : LAW) ? { ...s, count: 0 } : s),
  step: (s, dt) => {
    const walk = s.mode === "walk";
    // slow at first, so that each step is seen, and then faster
    const count = Math.min(walk ? MOST : LAW, s.count + dt * (walk ? 1.4 + (s.count > 10 ? (s.count - 10) * 0.5 : 0) : 1.4));
    return { state: { ...s, count }, done: count >= (walk ? MOST : LAW) };
  },
};
