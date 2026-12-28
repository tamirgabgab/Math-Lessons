import { pickExample, type Example } from "./examples";
import { clipped, rounded, type Box } from "./plane";
import { angleOf, arc, at, circle, dot, formula, INK, line, ltr, poly, text, type P } from "./svg";
import { H, W, type Fact, type Sim } from "./types";

/** Two sides and an angle that isn't between them: AC = b lies on one arm of the angle at A, and CB = a swings from C to the other arm. */
type State = { a: number; b: number; alpha: number; swing: number };

const UNIT = 32;
const A: P = [165, 262];
const LIMITS = { a: [0.5, 7], b: [2, 6.5], alpha: [15, 130] } as const;
const held = (v: number, [low, high]: readonly [number, number]) => Math.min(high, Math.max(low, v));
const rad = (deg: number) => (deg * Math.PI) / 180;
const EPS = 1e-9;

const corner = (s: State): P => at(A, UNIT * s.b, s.alpha);
const height = (s: State) => s.b * Math.sin(rad(s.alpha));

/** Every triangle that fits, with c = AB. The longer c first. */
export function triangles(s: State): { c: number; beta: number; gamma: number }[] {
  const over = s.a ** 2 - height(s) ** 2;
  if (over < -EPS) return [];
  const half = Math.sqrt(Math.max(0, over));
  const foot = s.b * Math.cos(rad(s.alpha));
  return (half < 1e-4 ? [foot] : [foot + half, foot - half]).filter((c) => c > 1e-6).map((c) => {
    const beta = (Math.atan2(height(s), c - foot) * 180) / Math.PI;
    return { c, beta, gamma: 180 - s.alpha - beta };
  });
}

/** The side ends on the other arm when it can, and otherwise it hangs straight down. */
const rest = (s: State): State => {
  const [first] = triangles(s);
  return { ...s, swing: first ? angleOf(corner(s), [A[0] + UNIT * first.c, A[1]]) : 270 };
};
const inside = ([x, y]: P) => x >= 8 && x <= W - 8 && y >= 8 && y <= H - 8;
const end = (s: State) => at(corner(s), UNIT * s.a, s.swing);
/** After b or the angle change, the end of the side may be out of the picture. */
const kept = (s: State) => (inside(end(s)) ? s : rest(s));
/** The side stops exactly at the height and at b, where the number of triangles changes. */
const stop = (s: State, a: number, near: number) => {
  const [v] = [height(s), s.b].sort((p, q) => Math.abs(p - a) - Math.abs(q - a));
  return Math.abs(v - a) < near ? v : Math.round(a * 10) / 10;
};

const tex = (v: number) => String(Number(v.toFixed(3)));
const degrees = (v: number) => ltr(`${rounded(v, 1)}°`);
const measures = (t: { c: number; beta: number; gamma: number }) => ltr(`β ${equal(t.beta)}°,  γ ${equal(t.gamma)}°,  c ${equal(t.c)}`);
const equal = (v: number) => { const r = rounded(v, 1); return r.startsWith("≈") ? r : `= ${r}`; };

function facts(s: State): Fact[] {
  const [h, found] = [height(s), triangles(s)];
  const sine = h / s.a;
  const blunt = s.alpha >= 90;
  const count = found.length === 2 ? "שניים: a גדולה מהגובה וקטנה מ-b"
    : found.length === 0 ? (blunt ? "אף אחד: הזווית לא חדה, ו-a לא גדולה מ-b" : "אף אחד: a קטנה מהגובה ולא מגיעה לצלע")
    : blunt ? "אחד: a גדולה מ-b" : Math.abs(s.a - h) < 1e-6 ? "אחד, ישר זווית: a שווה בדיוק לגובה" : "אחד: a לא קטנה מ-b";
  const out: Fact[] = [
    { id: "height", label: "הגובה מ-C: b·sin α", value: rounded(h) },
    { id: "count", label: "כמה משולשים יש", value: count },
    { id: "sine", label: "משפט הסינוסים: sin β", value: sine > 1 + EPS ? `${ltr(rounded(sine))} גדול מ-1, ולכן אין β כזאת` : rounded(sine) },
  ];
  if (found[0]) out.push({ id: "first", label: found[1] ? "המשולש הראשון" : "המשולש", value: measures(found[0]) });
  if (found[1]) out.push({ id: "second", label: "המשולש השני: 180° פחות β", value: measures(found[1]) });
  // the calculator gives an acute angle, and its supplement has to be ruled out
  else if (sine < 1 - 1e-6) {
    const other = 180 - (Math.asin(sine) * 180) / Math.PI;
    const angles = found[0] ? degrees(other) : `${degrees(180 - other)} או ${degrees(other)}`;
    out.push({ id: "second", label: found[0] ? "למה לא 180° פחות β" : "למה אין β", value: `${angles}, ויחד עם α זה 180° או יותר` });
  }
  return out;
}

const example = (title: string, a: number, b: number, alpha: number): Example<State> => ({ title, state: rest({ a, b, alpha, swing: 0 }) });
const EXAMPLES = [
  example("שני משולשים", 4, 6, 30),
  example("נוגעת בדיוק: משולש אחד ישר זווית", 6 * Math.sin(rad(30)), 6, 30),
  example("קצרה מדי: אין משולש", 2, 6, 30),
  example("a גדולה מ-b: משולש אחד", 6.5, 5, 40),
  example("זווית קהה: משולש אחד", 6, 4, 120),
  example("זווית קהה: אין משולש", 3, 4, 120),
];
const COLORS = [INK.green, INK.purple];
const FRAME: Box = { x: 4, y: 4, w: W - 8, h: H - 8 };

export const twoTriangles: Sim<State> = {
  id: "two-triangles",
  title: "משולש אחד, שניים או אף אחד",
  about: "שתי צלעות וזווית שלא ביניהן: הצלע שמול הזווית יכולה לפגוש את הצלע השלישית פעם, פעמיים או אף פעם",
  play: "מנדנד את הצלע שמול הזווית סביב C",
  initial: EXAMPLES[0].state as State,
  draw(s, shown) {
    const [C, D, found] = [corner(s), end(s), triangles(s)];
    const foot: P = [C[0], A[1]];
    const points = found.map((t): P => [A[0] + UNIT * t.c, A[1]]);
    const middle: P = [(A[0] + C[0]) / 2, (A[1] + C[1]) / 2];
    const sine = `\\frac{a}{\\sin\\alpha}=\\frac{b}{\\sin\\beta}\\ \\Rightarrow\\ \\sin\\beta=\\frac{b\\sin\\alpha}{a}=\\frac{${tex(s.b)}\\cdot\\sin ${s.alpha}^\\circ}{${tex(s.a)}}${rounded(height(s) / s.a).replace(/^≈?/, (sign) => (sign ? "\\approx" : "="))}`;
    return {
      svg: clipped([
        ...points.map((B, i) => poly([A, C, B], { color: "none", fill: COLORS[i], opacity: 0.16 }, true)),
        circle(C, UNIT * s.a, { color: INK.soft, width: 1.3, dashed: true }),
        line([FRAME.x, A[1]], A, { color: INK.grid, width: 1.5 }), line(A, [W, A[1]], { width: 2.5 }),
        arc(A, 34, 0, s.alpha, { color: INK.blue, width: 2.5 }),
        text(...at(A, s.alpha > 90 ? 20 : 52, s.alpha / 2), "α", { color: INK.blue, size: 18 }),
        shown("height") ? line(C, foot, { color: INK.soft, dashed: true }) + text(C[0] - 12, A[1] - (A[1] - C[1]) / 4, "h", { color: INK.soft }) : "",
        line(A, C, { color: INK.blue, width: 4 }),
        ...points.map((B, i) => line(C, B, { color: COLORS[i], width: 2.5 }) + dot(B, COLORS[i], 6) + text(B[0] + 4, B[1] + 20, points.length > 1 ? `B${"₁₂"[i]}` : "B", { color: COLORS[i], bold: true })),
        line(C, D, { color: INK.orange, width: 4 }),
        dot(A), text(A[0] - 16, A[1] + 16, "A", { bold: true }), text(C[0], C[1] - 20, "C", { bold: true }),
        text(...at(middle, 18, s.alpha + (s.alpha > 90 ? -90 : 90)), "b", { color: INK.blue, size: 20 }),
        text(...at([(C[0] + D[0]) / 2, (C[1] + D[1]) / 2], 17, s.swing + (s.alpha > 90 && !points.length ? -90 : 90)), "a", { color: INK.orange, size: 20 }),
        shown("sine") ? formula(16, 322, sine) : "",
      ].join(""), FRAME),
      handles: [
        { id: "C", label: "הקודקוד C, משנה את b ואת הזווית", x: C[0], y: C[1], color: INK.blue },
        ...(inside(D) ? [{ id: "D", label: "הקצה של הצלע a", x: D[0], y: D[1], color: INK.orange }] : []),
      ],
      facts: facts(s),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["a", "b", "alpha"], "נתונים שלי"),
    { kind: "slider", label: "a", value: s.a, text: rounded(s.a, 2), min: LIMITS.a[0], max: LIMITS.a[1], step: 0.1, set: (a) => rest({ ...s, a: stop(s, a, 0.049) }) }, // less than half a step, so that it is never stuck
    { kind: "slider", label: "b", value: s.b, text: rounded(s.b, 2), min: LIMITS.b[0], max: LIMITS.b[1], step: 0.1, set: (b) => rest({ ...s, b }) },
    { kind: "slider", label: "α", value: s.alpha, text: `${s.alpha}°`, min: LIMITS.alpha[0], max: LIMITS.alpha[1], step: 1, set: (alpha) => rest({ ...s, alpha }) },
  ],
  drag(s, handle, x, y) {
    if (handle === "C") {
      // below the arm there is no angle: it stays at its end
      const turn = angleOf(A, [x, y]);
      const alpha = Math.round(held(turn > 270 ? 0 : turn, LIMITS.alpha));
      return kept({ ...s, alpha, b: held(Math.round((Math.hypot(x - A[0], y - A[1]) / UNIT) * 10) / 10, LIMITS.b) });
    }
    const C = corner(s);
    return kept({ ...s, a: stop(s, held(Math.hypot(x - C[0], y - C[1]) / UNIT, LIMITS.a), 0.09), swing: angleOf(C, [x, y]) });
  },
  start: (s) => ({ ...s, swing: 180 }),
  step: (s, dt) => (s.swing + 45 * dt >= 360 ? { state: rest(s), done: true } : { state: { ...s, swing: s.swing + 45 * dt }, done: false }),
};
