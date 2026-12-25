import { pickExample, type Example } from "./examples";
import { continuous } from "./ivt";
import { axes, clipped, compile, curve, exactly, planeOf, slopeAt, snap, throughPoint, type Compiled, type Plane } from "./plane";
import { dot, formula, INK, line, path, text } from "./svg";
import type { Sim } from "./types";

/** f on [a, b] and the point (x, f(x)). */
type State = { latex: string; a: number; b: number; x: number; left: number; right: number };

const EXAMPLES: Example<State>[] = [
  { title: "e^x ו-ln x", state: { latex: "f(x)=e^x", a: -2.5, b: 1.2, x: 0.5, left: -3, right: 3.5 } },
  { title: "x² בקטע [0, 2]", state: { latex: "f(x)=x^2", a: 0, b: 2, x: 1, left: -1, right: 4 } },
  { title: "sin x ו-arcsin x", state: { latex: "f(x)=\\sin x", a: -1.5708, b: 1.5708, x: 0.6, left: -2, right: 2 } },
  { title: "x² בלי חח״ע", against: true, state: { latex: "f(x)=x^2", a: -1.5, b: 2, x: 1, left: -2, right: 4 } },
  { title: "x³ ב-0, שם הנגזרת מתאפסת", against: true, state: { latex: "f(x)=x^3", a: -1.4, b: 1.4, x: 0, left: -2.2, right: 2.2 } },
];

/** Both axes have the same scale, so that the mirror y = x is at 45 degrees. `left`…`right` is what the height shows. */
function view(s: State): Plane {
  const half = ((s.right - s.left) / 2) * (592 / 346);
  const middle = (s.left + s.right) / 2;
  return planeOf(middle - half, middle + half, s.left, s.right);
}

/** Is f one to one on [a, b]? A continuous function is exactly when it always goes the same way. null: not decided. */
export function oneToOne(latex: string, c: Compiled, a: number, b: number): boolean | null {
  if (!continuous(latex, c.f, a, b)) return null;
  const ys = Array.from({ length: 801 }, (_, i) => c.f(a + ((b - a) * i) / 800));
  const up = ys[800] > ys[0];
  return ys.every((y, i) => i === 0 || (up ? y > ys[i - 1] : y < ys[i - 1]));
}

/** Another point with the same height, for a function that isn't one to one. */
function twin(c: Compiled, s: State, x: number): number | null {
  const g = (t: number) => c.f(t) - c.f(x);
  const N = 600;
  const far = (s.b - s.a) / 50;
  for (let i = 0; i < N; i++) {
    let [lo, hi] = [s.a + ((s.b - s.a) * i) / N, s.a + ((s.b - s.a) * (i + 1)) / N];
    if (!(g(lo) * g(hi) <= 0)) continue;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (g(lo) * g(m) <= 0) hi = m; else lo = m; }
    if (Math.abs(lo - x) > far) return lo;
  }
  return null;
}

export const inverse: Sim<State> = {
  id: "inverse",
  title: "פונקציה הפוכה",
  about: "ההפוכה היא שיקוף בישר y = x, והשיפועים בנקודות המתאימות הם הופכיים",
  play: "מזיז את הנקודה לאורך הגרף",
  initial: { latex: "f(x)=e^x", a: -2.5, b: 1.2, x: 0.5, left: -3, right: 3.5 },
  draw(s) {
    const c = compile(s.latex);
    const p = view(s);
    const x = Math.min(s.b, Math.max(s.a, s.x));
    const y = c.f(x);
    const ok = Number.isFinite(y);
    const one = oneToOne(s.latex, c, s.a, s.b);
    const m = ok ? slopeAt(c, x) : null;
    const flat = m !== null && Math.abs(m) < 1e-4;
    const other = one === false && ok ? twin(c, s, x) : null;
    const ends = ([["a", s.a], ["b", s.b]] as const);
    let mirror = "";
    let pen = false;
    for (let i = 0; i <= 400; i++) {
      const t = s.a + ((s.b - s.a) * i) / 400;
      const v = c.f(t);
      if (Number.isFinite(v)) mirror += `${pen ? "L" : "M"}${Math.min(3000, Math.max(-3000, p.X(v))).toFixed(1)} ${p.Y(t).toFixed(1)}`;
      pen = Number.isFinite(v);
    }
    return {
      svg: [
        axes(p),
        clipped([
          line([p.X(s.left), p.Y(s.left)], [p.X(s.right), p.Y(s.right)], { color: INK.soft, dashed: true }),
          curve(c.f, p, INK.blue, s.a, s.b),
          path(mirror, { color: one === false ? INK.soft : INK.red, width: 3, dashed: one === false }),
          ok && m !== null ? throughPoint([x, y], m, p, INK.blue, true) : "",
          ok && m !== null && one !== false ? (flat ? line([p.X(y), p.box.y], [p.X(y), p.box.y + p.box.h], { color: INK.red, dashed: true, width: 2.5 }) : throughPoint([y, x], 1 / m, p, INK.red, true)) : "",
          ok ? line([p.X(x), p.Y(y)], [p.X(y), p.Y(x)], { color: INK.soft, width: 1.5 }) : "",
          other !== null ? line([p.X(p.left), p.Y(y)], [p.X(p.right), p.Y(y)], { color: INK.orange, width: 2 }) + dot([p.X(other), p.Y(y)], INK.orange) : "",
          ok ? dot([p.X(y), p.Y(x)], one === false ? INK.soft : INK.red, 6) : "",
        ].join("")),
        ...ends.map(([name, t]) => text(p.X(t), p.Y(0) + (p.Y(0) > 330 ? -22 : 32), name, { size: 18, bold: true, color: INK.orange })),
        formula(34, 20, c.latex, INK.blue, 19),
        text(604, 30, "y = x", { size: 15, color: INK.soft, anchor: "end" }),
        text(604, 54, one === false ? "השיקוף" : "ההפוכה", { size: 15, color: one === false ? INK.soft : INK.red, anchor: "end" }),
      ].join(""),
      handles: [
        ...ends.map(([name, t]) => ({ id: name, label: `הקצה ${name}`, x: p.X(t), y: p.Y(0), color: INK.orange })),
        ...(ok ? [{ id: "x", label: "הנקודה על הגרף", x: p.X(x), y: Math.min(360, Math.max(14, p.Y(y))), color: INK.blue }] : []),
      ],
      facts: [
        { id: "point", label: "הנקודה על f", value: ok ? `(${exactly(x)}, ${exactly(y)})`.replace(/≈ /g, "") : "לא מוגדר" },
        { id: "slope", label: "השיפוע של f", value: m === null ? "לא קיים" : flat ? "0" : exactly(m) },
        ...(one === false ? [] : [{ id: "inverse", label: "השיפוע של ההפוכה", value: m === null ? "לא קיים" : flat ? "לא קיים, המשיק אנכי" : exactly(1 / m) }]),
        { id: "one", label: "חד-חד-ערכית בקטע?", value: one === null ? "לא הוכרע" : one ? "כן" : "לא" },
      ],
      ...(one === false ? { note: "ישר אופקי חותך את הגרף יותר מפעם אחת, ולכן השיקוף אינו גרף של פונקציה. אפשר לגרור את a או את b ולצמצם את הקטע." } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex", "a"], "פונקציה או קטע שלי"),
    { kind: "button", label: "לקצה a", apply: () => ({ ...s, x: s.a }) },
  ],
  drag(s, handle, px) {
    const p = view(s);
    const x = Math.min(p.right, Math.max(p.left, snap(p.toX(px), p)));
    const least = p.step / 5;
    if (handle === "a") return { ...s, a: Math.min(x, s.b - least) };
    if (handle === "b") return { ...s, b: Math.max(x, s.a + least) };
    return { ...s, x: Math.min(s.b, Math.max(s.a, x)) };
  },
  start: (s) => (s.x >= s.b - (s.b - s.a) / 200 ? { ...s, x: s.a } : s),
  step(s, dt) {
    const x = Math.min(s.b, Math.max(s.a, s.x)) + ((s.b - s.a) / 8) * dt;
    return x >= s.b ? { state: { ...s, x: s.b }, done: true } : { state: { ...s, x }, done: false };
  },
};
