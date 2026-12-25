import { pickExample, type Example } from "./examples";
import { breaks } from "./meanValue";
import { axes, clipped, compile, curve, exactly, plane, rounded, snap, toY, type Fn, type Plane } from "./plane";
import { dot, formula, INK, line, ltr, rect, text } from "./svg";
import type { Sim } from "./types";

/** `k` counts the halvings; it may be a fraction while playing. */
type State = { latex: string; a: number; b: number; y: number; k: number; left: number; right: number };

export const MOST_HALVINGS = 14;
const EXAMPLES: Example<State>[] = [
  { title: "x³ − x − 1 = 0", state: { latex: "f(x)=x^3-x-1", a: 0, b: 2, y: 0, left: -0.5, right: 2.4, k: 0 } },
  { title: "cos x = x", state: { latex: "f(x)=\\cos x-x", a: 0, b: 1.5, y: 0, left: -0.5, right: 2, k: 0 } },
  { title: "שלושה פתרונות, החצייה מוצאת אחד", state: { latex: "f(x)=x^3-3x", a: -2.2, b: 2, y: 0.5, left: -2.5, right: 2.5, k: 0 } },
  { title: "קפיצה מעל הערך", against: true, state: { latex: "f(x)=\\frac{\\left|x\\right|}{x}+\\frac{x}{2}", a: -1.5, b: 2, y: 0.2, left: -2, right: 2.5, k: 0 } },
  { title: "1/x בין ערך שלילי לחיובי", against: true, state: { latex: "f(x)=\\frac{1}{x}", a: -1, b: 2, y: 0, left: -2, right: 2.5, k: 0 } },
];

const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);
const halvings = (s: State) => Math.min(MOST_HALVINGS, Math.max(0, Math.floor(s.k + 1e-9)));

/** The interval after k halvings: always the half where f − y changes its sign. null when it doesn't change it on [a, b]. */
export function bisect(f: Fn, a: number, b: number, y: number, k: number): [number, number] | null {
  const g = (x: number) => f(x) - y;
  let [lo, hi] = [a, b];
  if (!(g(a) * g(b) <= 0)) return null;
  if (g(lo) === 0) return [lo, lo];
  if (g(hi) === 0) return [hi, hi];
  for (let i = 0; i < k; i++) {
    const m = (lo + hi) / 2;
    const v = g(m);
    if (v === 0) return [m, m];
    // where f isn't defined there is no sign to compare; the left half is as good as the right one
    if (Number.isFinite(v) && v * g(lo) > 0) lo = m; else hi = m;
  }
  return [lo, hi];
}

const known = new Map<string, boolean>();
export function continuous(latex: string, f: Fn, a: number, b: number): boolean {
  const key = `${latex}|${a}|${b}`;
  let v = known.get(key);
  if (v === undefined) {
    if (known.size > 500) known.clear();
    const xs = Array.from({ length: 401 }, (_, i) => a + ((b - a) * i) / 400);
    known.set(key, (v = xs.every((x) => Number.isFinite(f(x))) && !breaks(f, xs)));
  }
  return v;
}

export const ivt: Sim<State> = {
  id: "ivt",
  title: "ערך הביניים וחצייה",
  about: "פונקציה רציפה שעוברת מצד אחד של הערך לצד השני חייבת לקבל אותו, והחצייה מוצאת היכן",
  play: "חוצה את הקטע שוב ושוב",
  initial: { latex: "f(x)=x^3-x-1", a: 0, b: 2, y: 0, k: 0, left: -0.5, right: 2.4 },
  draw(s) {
    const c = compile(s.latex);
    const p = view(s);
    const k = halvings(s);
    const [fa, fb] = [c.f(s.a), c.f(s.b)];
    const now = bisect(c.f, s.a, s.b, s.y, k);
    const smooth = continuous(s.latex, c.f, s.a, s.b);
    const found = now && now[0] === now[1];
    const Y = p.Y(s.y);
    const under = p.Y(0) > 330 ? -22 : 32;
    const middle = now ? (now[0] + now[1]) / 2 : NaN;
    // f at the end of the search, to tell a solution from a jump
    const last = now && !smooth ? bisect(c.f, s.a, s.b, s.y, 60)! : null;
    const misses = last && !(Math.abs(c.f((last[0] + last[1]) / 2) - s.y) < 1e-6 * (1 + Math.abs(s.y)));
    const side = (x: number) => (Number.isFinite(c.f(x)) ? dot([p.X(x), p.Y(c.f(x))], c.f(x) > s.y ? INK.green : INK.red) : "");
    return {
      svg: [
        axes(p),
        clipped([
          now && !found ? rect(p.X(now[0]), p.box.y, Math.max(1.5, p.X(now[1]) - p.X(now[0])), p.box.h, { color: "none", fill: INK.orange, opacity: 0.2 }) : "",
          line([p.X(p.left), Y], [p.X(p.right), Y], { color: INK.purple, width: 2.5 }),
          curve(c.f, p, INK.line),
          now ? line([p.X(middle), p.box.y], [p.X(middle), p.box.y + p.box.h], { color: found ? INK.green : INK.orange, dashed: !found, width: 2 }) : "",
        ].join("")),
        side(s.a), side(s.b),
        ...([["a", s.a], ["b", s.b]] as const).map(([name, x]) => text(p.X(x), p.Y(0) + under, name, { size: 19, bold: true, color: INK.blue })),
        text(604, Y - 13, "c", { size: 18, bold: true, color: INK.purple, anchor: "end" }),
        formula(34, 20, c.latex, INK.line, 19),
        text(604, 30, k === 1 ? "חצייה אחת" : `${ltr(String(k))} חציות`, { size: 17, bold: true, anchor: "end" }),
      ].join(""),
      handles: [
        { id: "a", label: "הקצה a", x: p.X(s.a), y: p.Y(0), color: INK.blue },
        { id: "b", label: "הקצה b", x: p.X(s.b), y: p.Y(0), color: INK.blue },
        { id: "y", label: "הערך c", x: p.box.x + 14, y: Math.min(360, Math.max(14, Y)), color: INK.purple },
      ],
      facts: [
        { id: "fa", label: "f(a)", value: Number.isFinite(fa) ? exactly(fa) : "לא מוגדר" },
        { id: "fb", label: "f(b)", value: Number.isFinite(fb) ? exactly(fb) : "לא מוגדר" },
        ...(now
          ? [
              { id: "now", label: found ? "הפתרון x₀" : "הקטע עכשיו", value: found ? exactly(now[0]) : `(${now.map((x) => String(Number(x.toFixed(5)))).join(" , ")})` },
              { id: "length", label: "אורך הקטע", value: rounded(now[1] - now[0], 5) },
            ]
          : []),
      ],
      ...(!Number.isFinite(fa) || !Number.isFinite(fb) ? { note: "הפונקציה לא מוגדרת באחד הקצוות. אפשר לגרור אותו." }
        : !now ? { note: "הערך c לא נמצא בין f(a) ל-f(b), ולכן המשפט לא אומר אם הפונקציה מקבלת אותו." }
        : misses ? { note: "הפונקציה לא רציפה בקטע, ולכן המשפט לא מבטיח פתרון. החצייה מובילה לנקודת אי-הרציפות, לא לפתרון." }
        : !smooth ? { note: "הפונקציה לא רציפה בקטע, ולכן המשפט לא מבטיח פתרון. כאן במקרה יש אחד." }
        : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"]),
    { kind: "button", label: "חצייה אחת", apply: () => ({ ...s, k: Math.min(MOST_HALVINGS, halvings(s) + 1) }) },
    { kind: "button", label: "מהתחלה", apply: () => ({ ...s, k: 0 }) },
  ],
  drag(s, handle, px, py) {
    const p = view(s);
    if (handle === "y") return { ...s, k: 0, y: Number(Math.min(p.top, Math.max(p.bottom, toY(p, py))).toFixed(1)) };
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    const least = p.step / 5;
    if (handle === "a") return { ...s, k: 0, a: Math.min(x, s.b - least) };
    return handle === "b" ? { ...s, k: 0, b: Math.max(x, s.a + least) } : s;
  },
  start: (s) => (halvings(s) >= MOST_HALVINGS ? { ...s, k: 0 } : s),
  step(s, dt) {
    const k = s.k + 1.1 * dt;
    const { f } = compile(s.latex);
    const now = bisect(f, s.a, s.b, s.y, Math.floor(k));
    return !now || now[0] === now[1] || k >= MOST_HALVINGS ? { state: { ...s, k: Math.min(k, MOST_HALVINGS) }, done: true } : { state: { ...s, k }, done: false };
  },
};
