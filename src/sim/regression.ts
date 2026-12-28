import { fitLine } from "../stats/regression";
import { pickExample, type Example } from "./examples";
import { axes, clipped, planeOf, rounded, throughPoint, toY } from "./plane";
import { circle, dot, INK, line, ltr, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** Points that are dragged, their regression line, and the squares that the line makes as small as possible. */
type State = { points: string; mode: string; squares: boolean; guess: boolean; ax: number; ay: number; bx: number; by: number; home: number; t: number };

const SIDE = 10;
/** The most points, so that the picture stays readable. */
const MOST = 30;
// one unit is the same on both axes: the square of an error is drawn as a real square
const PLANE = planeOf(-0.4, 16.2, -0.6, SIDE + 0.1, { x: 24, y: 10, w: 16.6 * 33.5, h: 10.7 * 33.5 });
const round = (v: number) => Math.round(v * 10) / 10;
const held = (v: number) => Math.min(SIDE, Math.max(0, v));
/** From the picture to a point with one decimal, inside the square of the data. */
const read = (x: number, y: number): P => [round(held(PLANE.toX(x))), round(held(toY(PLANE, y)))];
const at = ([x, y]: P): P => [PLANE.X(x), PLANE.Y(y)];

export const pointsOf = (s: Pick<State, "points">): P[] => s.points.split(";").map((p) => p.split(",").map(Number)).filter((p) => p.length === 2 && p.every(Number.isFinite)).map(([x, y]) => [held(x), held(y)]);
const write = (ps: readonly P[]) => ps.map((p) => p.join(",")).join(";");

interface Fit { m: number; b: number; r: number | null }
/** The line of least squares. A message when there is none. */
export function fit(ps: readonly P[]): Fit | string {
  const [xs, ys] = [ps.map((p) => p[0]), ps.map((p) => p[1])];
  // equal heights: the line is there, but r is 0/0
  if (ps.length > 2 && new Set(ys).size === 1 && new Set(xs).size > 1) return { m: 0, b: ys[0], r: null };
  try {
    const { b0, b1, r } = fitLine(xs, ys);
    return { m: b1, b: b0, r };
  } catch (e) {
    return (e as Error).message;
  }
}
export const loss = (ps: readonly P[], m: number, b: number) => ps.reduce((sum, [x, y]) => sum + (y - m * x - b) ** 2, 0);
const own = (s: State) => { const m = (s.by - s.ay) / (s.bx - s.ax); return { m, b: s.ay - m * s.ax }; };
/** Where the handles of the guess are when it lies on the best line. */
function ends({ m, b }: Fit): [P, P] {
  const cuts = m ? [-b / m, (SIDE - b) / m].sort((p, q) => p - q) : [0, SIDE];
  const [from, to] = [Math.max(0, cuts[0]), Math.min(SIDE, cuts[1])];
  return [0.1, 0.9].map((k): P => { const x = from + (to - from) * k; return [x, m * x + b]; }) as [P, P];
}

const equation = ({ m, b }: { m: number; b: number }) => {
  const [slope, free] = [Number(m.toFixed(2)), Number(b.toFixed(2))];
  const x = slope === 1 ? "x" : slope === -1 ? "-x" : slope ? `${slope}x` : "";
  return ltr(`y = ${x ? `${x}${free ? ` ${free < 0 ? "-" : "+"} ${Math.abs(free)}` : ""}` : free}`);
};
const meaning = (r: number) => {
  const size = Math.abs(r);
  if (size > 1 - 1e-9) return "כל הנקודות על ישר אחד";
  if (size < 0.2) return "כמעט אין קשר ליניארי";
  return `קשר ליניארי ${r > 0 ? "חיובי" : "שלילי"}, ${size > 0.8 ? "חזק" : size > 0.5 ? "בינוני" : "חלש"}`;
};

/** A point that was stopped on its way by the play button goes back to its place before anything else changes. */
const settled = (s: State): State => (s.t > 0 && !s.guess ? { ...s, t: 0, points: write(pointsOf(s).map((p, i, all) => (i === all.length - 1 ? [p[0], s.home] : p))) } : { ...s, t: 0 });

const START = "1,2.1;2,2.6;3,4;4,4.2;5,5.6;6,5.7;7,7.2;8,7.4";
const EXAMPLES: Example<State>[] = [
  { title: "קשר חזק וחיובי", state: { points: START } },
  { title: "קשר חזק ושלילי", state: { points: "1,8.4;2,8;3,6.5;4,6.6;5,5;6,4.8;7,3.2;8,3" } },
  { title: "קשר חלש", state: { points: "1,3;2,6;3,2.8;4,6.4;5,4;6,7.4;7,3.9;8,7.2;9,5" } },
  { title: "נקודה חריגה אחת מסיטה את הישר", state: { points: "1,2;2,2.6;3,3.1;4,3.4;5,4.1;6,4.4;7,5;9,0.5" } },
  { title: "נקודה אחת יוצרת קשר", state: { points: "1,2;1.5,3;2,1.8;2.5,3;3,2;2,2.6;9.5,9" } },
  { title: "קשר שאינו ליניארי: r = 0", against: true, state: { points: "1,8;2,5.5;3,3.7;4,2.6;5,2.2;6,2.6;7,3.7;8,5.5;9,8" } },
];

export const regressionSim: Sim<State> = {
  id: "regression",
  title: "ישר הרגרסיה ונקודה חריגה",
  about: "גוררים נקודות, והישר ומקדם המתאם משתנים איתן. הישר הוא זה שסכום ריבועי השגיאות שלו הכי קטן",
  play: "מזיז את הנקודה האחרונה למעלה ולמטה. בניחוש: מעביר את הישר שלך אל הישר הטוב ביותר",
  initial: { points: START, mode: "add", squares: true, guess: false, ax: 1, ay: 5, bx: 9, by: 5, home: 0, t: 0 },
  draw(s, shown) {
    const ps = pointsOf(s);
    const best = fit(ps);
    const mine = s.guess ? own(s) : null;
    const found = typeof best === "string" ? null : best;
    // while guessing, the best line is an answer like the others
    const seen = found && (!mine || shown("line")) ? found : null;
    const now = mine ?? found;
    const mean: P = [0, 1].map((k) => ps.reduce((sum, p) => sum + p[k], 0) / ps.length) as [number, number];
    const unit = PLANE.X(1) - PLANE.X(0);
    const squares = now && s.squares ? ps.map(([x, y]) => {
      const guess = now.m * x + now.b;
      const size = Math.abs(y - guess) * unit;
      const color = mine ? INK.orange : INK.red;
      return rect(PLANE.X(x), PLANE.Y(Math.max(y, guess)), size, size, { color, width: 1, fill: color, opacity: 0.14 });
    }) : [];
    const r = found?.r ?? null;
    return {
      svg: [
        clipped([
          axes(PLANE), ...squares,
          ...(now ? ps.map(([x, y]) => line(at([x, y]), at([x, now.m * x + now.b]), { color: mine ? INK.orange : INK.red, width: 2 })) : []),
          seen ? throughPoint([0, seen.b], seen.m, PLANE, INK.blue) : "",
          mine ? throughPoint([s.ax, s.ay], mine.m, PLANE, INK.orange) : "",
          found && shown("mean") ? circle(at(mean), 9, { color: INK.purple, width: 3 }) + dot(at(mean), INK.purple, 3) : "",
        ].join(""), { x: 0, y: 0, w: 640, h: 380 }),
        // the scale of r, beside the points
        r !== null && shown("r") ? [
          line([430, 40], [610, 40], { color: INK.soft }), ...[-1, 0, 1].map((k) => line([520 + 90 * k, 34], [520 + 90 * k, 46], { color: INK.soft }) + text(520 + 90 * k, 58, String(k), { size: 14, color: INK.soft })),
          dot([520 + 90 * r, 40], INK.purple, 7), text(520, 18, `r = ${Number(r.toFixed(2))}`, { color: INK.purple, bold: true }),
        ].join("") : "",
      ].join(""),
      handles: [
        ...ps.map((p, i) => ({ id: `p${i}`, label: `נקודה ${i + 1}`, x: at(p)[0], y: at(p)[1], color: INK.green })),
        ...(mine ? [["a", s.ax, s.ay] as const, ["b", s.bx, s.by] as const].map(([id, x, y]) => ({ id, label: "קצה של הישר שלך", x: PLANE.X(x), y: PLANE.Y(y), color: INK.orange })) : []),
      ],
      facts: found ? [
        ...(mine ? [{ id: "mine", label: "סכום הריבועים של הישר שלך", value: rounded(loss(ps, mine.m, mine.b), 2) }] : []),
        { id: "least", label: mine ? "הסכום הקטן ביותר האפשרי" : "סכום ריבועי השגיאות", value: rounded(loss(ps, found.m, found.b), 2) },
        { id: "line", label: "ישר הרגרסיה", value: equation(found) },
        ...(r !== null ? [{ id: "r", label: "מקדם המתאם r", value: rounded(r) }, { id: "meaning", label: "מה זה אומר", value: meaning(r) }] : []),
        { id: "mean", label: "הנקודה (x̄, ȳ), תמיד על הישר", value: ltr(`(${mean.map((v) => Number(v.toFixed(2))).join(", ")})`) },
      ] : [],
      note: typeof best === "string" ? best : r === null ? "כל ערכי ה-y שווים: הישר אופקי, ול-r אין ערך" : undefined,
      hint: s.mode === "erase" ? "לחיצה על נקודה מוחקת אותה" : ps.length < MOST ? "לחיצה במקום ריק מוסיפה נקודה" : undefined,
    };
  },
  controls: (s) => [
    { kind: "tools", label: "מה עושה לחיצה", value: s.mode, options: [["add", "הוסף וגרור"], ["erase", "מחק נקודות"]], set: (mode) => ({ ...s, mode }) },
    pickExample({ ...s, t: 0 }, EXAMPLES, ["points"], "הנקודות שלי"),
    { kind: "check", label: "ריבועי השגיאות", value: s.squares, set: (squares) => ({ ...s, squares }) },
    { kind: "check", label: "נחש את הישר", value: s.guess, set: (guess) => ({ ...settled(s), guess }) },
  ],
  drag(s, handle, x, y) {
    const [px, py] = read(x, y);
    // the two ends of the guess never meet, so it always has a slope
    if (handle === "a") return { ...s, ax: Math.min(px, s.bx - 0.5), ay: py };
    if (handle === "b") return { ...s, bx: Math.max(px, s.ax + 0.5), by: py };
    const now = settled(s);
    return { ...now, points: write(pointsOf(now).map((p, i) => (handle === `p${i}` ? [px, py] : p))) };
  },
  tap: (s, handle) => (s.mode === "erase" && handle.startsWith("p") ? { ...settled(s), points: write(pointsOf(settled(s)).filter((_, i) => handle !== `p${i}`)) } : s),
  tapDoes: "מוחק אותה במצב מחיקה",
  press(s, x, y) {
    const ps = pointsOf(s);
    const near = [...ps, ...(s.guess ? [[s.ax, s.ay], [s.bx, s.by]] as P[] : [])].some((p) => Math.hypot(at(p)[0] - x, at(p)[1] - y) <= 20);
    const [vx, vy] = [PLANE.toX(x), toY(PLANE, y)];
    if (s.mode !== "add" || near || ps.length >= MOST || vx < -0.1 || vx > SIDE + 0.1 || vy < -0.1 || vy > SIDE + 0.1) return null;
    return { ...settled(s), points: write([...pointsOf(settled(s)), read(x, y)]) };
  },
  start: (s) => (s.t > 0 ? s : { ...s, home: pointsOf(s).at(-1)?.[1] ?? 0 }),
  step(s, dt) {
    const ps = pointsOf(s);
    if (s.guess) {
      const best = fit(ps);
      if (typeof best === "string") return { state: s, done: true };
      const [a, b] = ends(best);
      const t = s.t + dt / 2;
      if (t >= 1) return { state: { ...s, t: 0, ax: a[0], ay: a[1], bx: b[0], by: b[1] }, done: true };
      const k = dt / 2 / (1 - s.t);
      return { state: { ...s, t, ax: s.ax + (a[0] - s.ax) * k, ay: s.ay + (a[1] - s.ay) * k, bx: s.bx + (b[0] - s.bx) * k, by: s.by + (b[1] - s.by) * k }, done: false };
    }
    if (!ps.length) return { state: s, done: true };
    // up to the top, down to the bottom, and back to where it was
    const t = s.t + dt / 6;
    const way = 2 * SIDE * Math.min(1, t);
    const y = way < SIDE - s.home ? s.home + way : way < 2 * SIDE - s.home ? 2 * SIDE - s.home - way : way - 2 * SIDE + s.home;
    const last: P = [ps[ps.length - 1][0], t >= 1 ? s.home : round(held(y))];
    return { state: { ...s, t: t >= 1 ? 0 : t, points: write([...ps.slice(0, -1), last]) }, done: t >= 1 };
  },
};
