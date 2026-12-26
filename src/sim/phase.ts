import { evaluate, type Expr } from "../investigate/expr";
import { readSurface, tex } from "../multi/common";
import type { Fn2, P } from "../ode/field";
import { STABILITY } from "../systems/classify";
import { follow, restsOf, type Moment, type Rest, type Window } from "../systems/flow";
import { field, level } from "./contour";
import { pickExample, type Example } from "./examples";
import { axes, clipped, exactly, planeOf, snap, toY, type Plane } from "./plane";
import { dot, formula, INK, ltr, poly, text } from "./svg";
import type { Sim } from "./types";
import { arrows, pointer } from "./vectorField";

/** The phase plane of x' = f(x, y), y' = g(x, y): one solution with its x(t) and y(t), or the whole picture. */
type State = { f: string; g: string; x: number; y: number; left: number; right: number; low: number; high: number; show: string; t: number };

const view = { left: -3, right: 3, low: -3, high: 3 };
const EXAMPLES: Example<State>[] = [
  { title: "אוכף", state: { f: "x+2y", g: "2x+y", ...view, x: -2.7, y: 2.4 } },
  { title: "צומת יציב", state: { f: "-2x+y", g: "x-2y", ...view, x: 2.4, y: -1.2 } },
  { title: "מוקד יציב", state: { f: "-\\frac{x}{4}-2y", g: "2x-\\frac{y}{4}", ...view, x: 2.7, y: 0 } },
  { title: "מוקד לא יציב", state: { f: "\\frac{x}{4}-2y", g: "2x+\\frac{y}{4}", ...view, x: 0.3, y: 0 } },
  { title: "מרכז", state: { f: "2y", g: "-x", ...view, x: 2.1, y: 0 } },
  { title: "צומת מנוון", state: { f: "-x+y", g: "-y", ...view, x: -2.4, y: 2.4 } },
  { title: "טורף ונטרף", state: { f: "x(2-y)", g: "y(x-1)", left: -0.5, right: 5.5, low: -0.5, high: 5.5, x: 1, y: 1 } },
  { title: "תחרות בין שני מינים", state: { f: "x(3-x-2y)", g: "y(2-x-y)", left: -0.5, right: 4.5, low: -0.5, high: 4.5, x: 0.3, y: 0.4 } },
  { title: "מטוטלת", state: { f: "y", g: "-\\sin x", left: -6, right: 6, low: -4, high: 4, x: 1.4, y: 0 } },
  { title: "מטוטלת עם חיכוך", state: { f: "y", g: "-\\sin x-\\frac{y}{4}", left: -6, right: 6, low: -4, high: 4, x: -5, y: 3.2 } },
  { title: "ואן דר פול: מחזור גבולי", state: { f: "y", g: "(1-x^2)y-x", left: -4, right: 4, low: -4, high: 4, x: 0.4, y: 0 } },
];
const T = 12;
const LEFT = { x: 24, y: 14, w: 346, h: 346 };
const RIGHT = { x: 404, y: 56, w: 220, h: 270 };

interface Known { f: Fn2; g: Fn2; latex: string; rests: Rest[]; linear: boolean }
const known = new Map<string, Known>();
function systemOf(f: string, g: string): Known {
  const key = `${f}|${g}`;
  let s = known.get(key);
  if (!s) {
    const [a, b] = [readSurface(f), readSurface(g)];
    const fn = (e: Expr): Fn2 => (x, y) => evaluate(e, { x, y });
    const straight = (h: Fn2) => [[1.3, -0.7, 0.4, 2.1], [-2.2, 0.9, 1.7, 0.3]].every(([x, y, u, v]) => Math.abs(h(x + u, y + v) - h(x, y) - h(u, v) + h(0, 0)) < 1e-9);
    s = { f: fn(a), g: fn(b), latex: `x'=${tex(a)},\\quad y'=${tex(b)}`, rests: restsOf(a, b), linear: straight(fn(a)) && straight(fn(b)) };
    if (known.size > 40) known.clear();
    known.set(key, s);
  }
  return s;
}
const windowOf = (s: State): Window => ({ left: s.left, right: s.right, bottom: s.low, top: s.high });
const planeFor = (s: State): Plane => planeOf(s.left, s.right, s.low, s.high, LEFT);
const put = (p: Plane, list: readonly Moment[]): P[] => list.map(({ x, y }) => [p.X(x), p.Y(y)]);

const pictures = new Map<string, string>();
const kept = (key: string, make: () => string) => {
  let svg = pictures.get(key);
  if (svg === undefined) {
    if (pictures.size > 40) pictures.clear();
    pictures.set(key, (svg = make()));
  }
  return svg;
};
/** Solutions from points around the picture, each with an arrow in the direction of the time. */
function family(s: State, S: Known, p: Plane): string {
  return kept(["family", s.f, s.g, s.left, s.right, s.low, s.high].join("|"), () => {
    const w = windowOf(s);
    const [cx, cy, rx, ry] = [(s.left + s.right) / 2, (s.low + s.high) / 2, (s.right - s.left) / 2, (s.high - s.low) / 2];
    const starts = [0.93, 0.6, 0.28].flatMap((r, k) => Array.from({ length: 8 }, (_, i): P => {
      const a = ((i + k / 2) * Math.PI) / 4 + 0.2;
      return [cx + r * rx * Math.cos(a), cy + r * ry * Math.sin(a)];
    }));
    return starts.map((q) => {
      const on = put(p, follow(S.f, S.g, q, 5, w, 0.04));
      const back = put(p, follow(S.f, S.g, q, -2, w, 0.04));
      const near = on.findIndex((z) => Math.hypot(z[0] - on[0][0], z[1] - on[0][1]) > 14);
      return poly(back, { color: INK.purple, width: 1.6 }) + poly(on, { color: INK.purple, width: 1.6 }) + (near > 0 ? pointer(on[0], on[near], INK.purple, 2) : "");
    }).join("");
  });
}
/** x' = 0 and y' = 0 */
function nullclines(s: State, S: Known, p: Plane): string {
  return kept(["null", s.f, s.g, s.left, s.right, s.low, s.high].join("|"), () => [[S.f, INK.green], [S.g, INK.red]].map(([h, color]) =>
    level(field(h as Fn2, { ...windowOf(s), nx: 90, ny: 90 }), 0).map((c) => poly(c.map(([x, y]): P => [p.X(x), p.Y(y)]), { color: color as string, width: 2.5, dashed: true })).join("")).join(""));
}
/** The lines of the real eigenvectors through an equilibrium of a linear system. */
function lines({ x, y, A, eigen: E }: Rest, s: State, p: Plane): string {
  if (E.complex || !E.det || (E.disc === 0 && !A[0][1] && !A[1][0])) return "";
  const far = s.right - s.left + s.high - s.low;
  return (E.disc === 0 ? [E.l1] : [E.l1, E.l2]).map((l) => {
    const [a, b] = Math.abs(A[0][0] - l) + Math.abs(A[0][1]) > 1e-9 ? [A[0][0] - l, A[0][1]] : [A[1][0], A[1][1] - l];
    const n = Math.hypot(a, b);
    const [u, v] = [(b / n) * far, (-a / n) * far];
    return poly([[p.X(x - u), p.Y(y - v)], [p.X(x + u), p.Y(y + v)]], { color: INK.orange, width: 2, dashed: true });
  }).join("");
}
const eigenText = ({ l1, l2, complex, disc }: Rest["eigen"]) =>
  ltr(complex ? `${l1 ? `${exactly(l1)} ` : ""}± ${exactly(l2) === "1" ? "" : /[/≈]/.test(exactly(l2)) ? `(${exactly(l2)})` : exactly(l2)}i` : disc === 0 ? `${exactly(l1)}, ${exactly(l1)}` : `${exactly(l1)}, ${exactly(l2)}`).replace(/-/g, "−");
const place = (r: { x: number; y: number }) => ltr(`(${exactly(r.x, 2)}, ${exactly(r.y, 2)})`.replace(/-/g, "−"));

export const phase: Sim<State> = {
  id: "phase",
  title: "מישור הפאזות",
  about: "פתרון של מערכת הוא מסילה במישור. לוחצים במקום ריק או גוררים את נקודת ההתחלה, ורואים לאן המסילה הולכת",
  play: "הזמן מתקדם",
  initial: { f: "x+2y", g: "2x+y", x: -2.7, y: 2.4, ...view, show: "one", t: 1 },
  draw(s) {
    const S = systemOf(s.f, s.g);
    const [p, w] = [planeFor(s), windowOf(s)];
    const on = follow(S.f, S.g, [s.x, s.y], T, w);
    const back = s.show === "one" ? follow(S.f, S.g, [s.x, s.y], -T, w) : [];
    const shown = on.filter((m) => m.t <= T * s.t + 1e-9);
    const now = shown[shown.length - 1];
    const seen = S.rests.filter((r) => r.x >= s.left && r.x <= s.right && r.y >= s.low && r.y <= s.high);
    const near = [...seen].sort((a, b) => Math.hypot(a.x - s.x, a.y - s.y) - Math.hypot(b.x - s.x, b.y - s.y))[0];
    // x and y against the time, without what has left the picture
    const out = on.findIndex((m) => m.x < s.left - 1 || m.x > s.right + 1 || m.y < s.low - 1 || m.y > s.high + 1);
    const visible = out > 0 ? on.slice(0, out) : on;
    const end = Math.min(T, Math.max(1, Math.ceil(visible[visible.length - 1].t)));
    const values = visible.flatMap((m) => [m.x, m.y]);
    const [low, high] = [Math.min(0, ...values), Math.max(0, ...values)];
    const pad = (high - low) * 0.08 || 1;
    const q = planeOf(0, end, low - pad, high + pad, RIGHT);
    const graph = (of: (m: Moment) => number, color: string) => poly(visible.filter((m) => m.t <= T * s.t + 1e-9).map((m): P => [q.X(m.t), q.Y(of(m))]), { color, width: 3 });
    const real = Number.isFinite(S.f(s.x, s.y) + S.g(s.x, s.y));
    return {
      svg: [
        axes(p),
        clipped([
          arrows([s.f, s.g, s.left, s.right, s.low, s.high].join("|"), S.f, S.g, p, 29),
          s.show === "many" ? family(s, S, p) : s.show === "null" ? nullclines(s, S, p) : S.linear && near ? lines(near, s, p) : "",
          poly(put(p, back), { color: INK.blue, width: 1.5, dashed: true }),
          poly(put(p, shown), { color: INK.blue, width: 3.5 }),
          ...seen.map((r) => dot([p.X(r.x), p.Y(r.y)], INK.red, 6)),
          s.t < 1 ? dot([p.X(now.x), p.Y(now.y)], INK.blue, 7) : "",
        ].join(""), LEFT),
        axes(q),
        clipped(graph((m) => m.x, INK.green) + graph((m) => m.y, INK.orange), RIGHT),
        text(RIGHT.x + 50, RIGHT.y - 12, "x(t)", { color: INK.green, bold: true }),
        text(RIGHT.x + 110, RIGHT.y - 12, "y(t)", { color: INK.orange, bold: true }),
        text(RIGHT.x + RIGHT.w - 4, q.Y(0) - 12, "t", { color: INK.soft }),
        formula(RIGHT.x - 14, 8, S.latex, INK.line, 13),
      ].join(""),
      handles: [{ id: "p", label: "נקודת ההתחלה", x: p.X(s.x), y: p.Y(s.y), color: INK.orange }],
      facts: near
        ? [
            { id: "rest", label: seen.length > 1 ? "שיווי המשקל הקרוב" : "שיווי המשקל", value: place(near) },
            { id: "eigen", label: S.linear ? "הערכים העצמיים" : "הערכים העצמיים של הלינאריזציה", value: eigenText(near.eigen) },
            { id: "kind", label: "הסוג", value: S.linear || near.kind.sure ? `${near.kind.name}, ${STABILITY[near.kind.stability]}` : `${near.kind.name} לפי הלינאריזציה, וזה לא מכריע` },
          ]
        : [{ id: "rest", label: "שיווי משקל", value: S.linear ? "אין נקודה מבודדת" : "אין בתחום הציור" }],
      hint: !real
        ? "המערכת לא מוגדרת בנקודה הזאת. אפשר לגרור אותה למקום אחר."
        : s.show === "null"
          ? "על הקו הירוק x′ = 0 והמסילה אנכית. על הקו האדום y′ = 0 והיא אופקית. הם נפגשים בשיווי משקל."
          : s.show === "many"
            ? "כל עקומה היא פתרון אחר. עקומות שונות אף פעם לא נחתכות."
            : S.linear && near && lines(near, s, p)
              ? "הקווים הכתומים הם כיווני הווקטורים העצמיים. מסילה שמתחילה עליהם נשארת עליהם."
              : "הקו המקווקו הוא מאיפה המסילה הגיעה. אפשר ללחוץ בכל מקום כדי להתחיל משם.",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["f", "g"], "מערכת שלי"),
    { kind: "choice", label: "מה מציגים", value: s.show, options: [["one", "מסילה אחת"], ["many", "תמונת הפאזות"], ["null", "נולקליינים"]], set: (show) => ({ ...s, show }) },
  ],
  drag: (s, handle, px, py) => (handle === "p" ? { ...s, ...placed(s, px, py), t: 1 } : s),
  press(s, px, py) {
    const inside = px >= LEFT.x && px <= LEFT.x + LEFT.w && py >= LEFT.y && py <= LEFT.y + LEFT.h;
    return inside ? { ...s, ...placed(s, px, py), t: 1 } : null;
  },
  start: (s) => (s.t >= 1 ? { ...s, t: 0 } : s),
  step(s, dt) {
    const t = s.t + dt / 9;
    return t >= 1 ? { state: { ...s, t: 1 }, done: true } : { state: { ...s, t }, done: false };
  },
};
function placed(s: State, px: number, py: number): { x: number; y: number } {
  const p = planeFor(s);
  return { x: Math.min(s.right, Math.max(s.left, snap(p.toX(px), p))), y: Math.min(s.high, Math.max(s.low, snap(toY(p, py), p))) };
}

/** A window that shows the equilibria and the start. */
export function phaseState(f: Expr, g: Expr, start: readonly [number, number] | null): Partial<State> {
  const rests = restsOf(f, g).filter((r) => Math.abs(r.x) <= 6 && Math.abs(r.y) <= 6);
  const points = [...rests.map((r): [number, number] => [r.x, r.y]), ...(start ? [start] : []), ...(rests.length ? [] : [[0, 0]] as const)];
  const span = (i: 0 | 1) => {
    const list = points.map((q) => q[i]);
    const [a, b] = [Math.min(...list), Math.max(...list)];
    const half = Math.max(3, (b - a) / 2 + 1.5);
    const middle = Math.round((a + b) / 2);
    return [middle - Math.ceil(half), middle + Math.ceil(half)];
  };
  const [[left, right], [low, high]] = [span(0), span(1)];
  // beside a point that the solutions go around or into, and not on an axis, where a system often stays
  const target = rests.find((r) => r.kind.name !== "אוכף") ?? rests[rests.length - 1];
  const far = target && target.kind.stability === "unstable" && target.kind.name !== "אוכף" ? 0.2 : 0.9;
  const [x, y] = start ?? (target ? [Number((target.x + far).toFixed(1)), Number((target.y + far / 2).toFixed(1))] : [right - 1, low + 2]);
  return { f: tex(f), g: tex(g), left, right, low, high, x, y };
}
