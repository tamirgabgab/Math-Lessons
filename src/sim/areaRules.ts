import { quad } from "../analysis/quadrature";
import { BOUNDS, boundOf, pointsOf, RULES, ruleSum, type Rule } from "../numeric/areas";
import { given } from "../numeric/common";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, exactly, plane, rounded, snap, type Compiled, type Fn, type Plane } from "./plane";
import { errorText } from "./roots";
import { dot, formula, INK, line, poly, text, type P } from "./svg";
import type { Sim } from "./types";

/** Rectangles, trapezoids and parabolas over the same parts. `n` may be a fraction while playing. */
type State = { latex: string; a: number; b: number; n: number; rule: string; left: number; right: number };
const MOST = 40;
const EXAMPLES: Example<State>[] = [
  { title: "1/x", state: { latex: "f(x)=\\frac{1}{x}", a: 1, b: 4, n: 4, left: 0.4, right: 4.6 } },
  { title: "sin x", state: { latex: "f(x)=\\sin x", a: 0, b: 3.1416, n: 4, left: -0.5, right: 3.8 } },
  { title: "בלי פונקציה קדומה", state: { latex: "f(x)=e^{-x^2}", a: 0, b: 2, n: 4, left: -0.6, right: 2.6 } },
  { title: "x³, סימפסון מדויקת", state: { latex: "f(x)=x^3-3x^2+4", a: 0, b: 3, n: 2, rule: "simpson", left: -0.5, right: 3.5 } },
  { title: "√x, נגזרת לא חסומה", state: { latex: "f(x)=\\sqrt{x}", a: 0, b: 4, n: 4, left: -0.4, right: 4.5 } },
];
const ruleOf = (s: State): Rule => (s.rule in RULES ? (s.rule as Rule) : "trapezoid");
const parts = (s: State) => { const n = Math.min(MOST, Math.max(1, Math.floor(s.n + 1e-9))); return ruleOf(s) === "simpson" ? Math.max(2, n - (n % 2)) : n; };
const view = (s: State): Plane => plane(compile(s.latex).f, s.left, s.right);
const known = new Map<string, { value: number; bounds: Map<Rule, number | null> }>();
/** The integral and the greatest derivatives don't change while playing. */
function facts(s: State, c: Compiled) {
  const key = `${s.latex}|${s.a}|${s.b}`;
  let k = known.get(key);
  if (!k) {
    if (known.size > 300) known.clear();
    known.set(key, (k = { value: quad(c.f, s.a, s.b), bounds: new Map() }));
  }
  return k;
}
function bound(s: State, c: Compiled, rule: Rule, n: number): number | null {
  const { bounds } = facts(s, c);
  if (!bounds.has(rule)) bounds.set(rule, boundOf({ g: given(c.expr, c.v), a: s.a, b: s.b, n: 1, eps: 0.001 }, rule)?.bound ?? null);
  const one = bounds.get(rule)!;
  return one === null ? null : one / n ** BOUNDS[rule].k;
}
/** The parabola through three points. */
const parabola = (f: Fn, l: number, r: number): Fn => { const m = (l + r) / 2; const h = m - l; const [p, q, t] = [f(l), f(m), f(r)]; return (x) => { const u = (x - m) / h; return q + (u * (t - p)) / 2 + (u * u * (p + t - 2 * q)) / 2; }; };
const tiny = (v: number) => (v < 1e-13 ? "0" : errorText(v));

export const areaRulesSim: Sim<State> = {
  id: "area-rules",
  title: "אינטגרל בקירוב: טרפזים וסימפסון",
  about: "מלבנים, טרפזים ופרבולות של סימפסון על אותם חלקים, והשגיאה של כל שיטה",
  play: "מגדיל את מספר החלקים",
  initial: { latex: "f(x)=\\frac{1}{x}", a: 1, b: 4, n: 4, rule: "trapezoid", left: 0.4, right: 4.6 },
  draw(s) {
    const c = compile(s.latex);
    const p = view(s);
    const rule = ruleOf(s);
    const n = parts(s);
    const h = (s.b - s.a) / n;
    const at = (x: number, y: number): P => [p.X(x), p.Y(y)];
    const ok = Array.from({ length: 101 }, (_, i) => c.f(s.a + ((s.b - s.a) * i) / 100)).every(Number.isFinite);
    const ends = ([["a", s.a], ["b", s.b]] as const).map(([name, x]) => text(p.X(x), p.Y(0) + (p.Y(0) > 330 ? -22 : 24), name, { size: 19, bold: true, color: INK.orange }));
    const { xs } = pointsOf(rule, s.a, s.b, n);
    const shape = (points: P[]) => poly(points, { color: INK.blue, fill: INK.blue, opacity: 0.22, width: n > 24 ? 0.8 : 1.5 }, true);
    const shapes = !ok ? [] : rule === "simpson"
      ? Array.from({ length: n / 2 }, (_, i) => { const [l, r] = [s.a + 2 * i * h, s.a + 2 * (i + 1) * h]; const q = parabola(c.f, l, r); return shape([at(l, 0), ...Array.from({ length: 21 }, (_, j) => { const x = l + ((r - l) * j) / 20; return at(x, q(x)); }), at(r, 0)]); })
      : rule === "trapezoid"
        ? Array.from({ length: n }, (_, i) => { const [l, r] = [s.a + i * h, s.a + (i + 1) * h]; return shape([at(l, 0), at(l, c.f(l)), at(r, c.f(r)), at(r, 0)]); })
        : xs.map((x, i) => { const [l, r] = [s.a + i * h, s.a + (i + 1) * h]; return shape([at(l, 0), at(l, c.f(x)), at(r, c.f(x)), at(r, 0)]); });
    const value = facts(s, c).value;
    const sum = ruleSum(c.f, rule, s.a, s.b, n);
    const limit = ok ? bound(s, c, rule, n) : null;
    const others = (Object.keys(RULES) as Rule[]).filter((x) => x !== rule && x !== "right" && !(x === "simpson" && n % 2)).map((x) => ({ id: `other-${x}`, label: `השגיאה, ${RULES[x]}`, value: tiny(Math.abs(ruleSum(c.f, x, s.a, s.b, n) - value)) }));
    return {
      svg: [
        axes(p),
        clipped([...shapes, curve(c.f, p, INK.line), ...(ok && n <= 24 ? xs.map((x) => dot(at(x, c.f(x)), INK.red, 3.5)) : []), ...[s.a, s.b].map((x) => line(at(x, 0), at(x, c.f(x) || 0), { color: INK.orange, dashed: true, width: 1.5 }))].join("")),
        ...ends,
        formula(34, 20, c.latex, INK.line, 19),
      ].join(""),
      handles: [{ id: "a", label: "הקצה a", x: p.X(s.a), y: p.Y(0), color: INK.orange }, { id: "b", label: "הקצה b", x: p.X(s.b), y: p.Y(0), color: INK.orange }],
      facts: ok ? [
        { id: "sum", label: "הקירוב", value: rounded(sum, 7) },
        { id: "value", label: "האינטגרל", value: Number.isFinite(value) ? exactly(value, 7) : "לא חושב" },
        { id: "error", label: "השגיאה", value: tiny(Math.abs(sum - value)) },
        { id: "bound", label: "חסם השגיאה", value: limit === null ? "אין: הנגזרת לא חסומה בקטע" : tiny(limit) },
        ...others,
      ] : [],
      ...(ok ? {} : { note: "הפונקציה לא מוגדרת בכל הקטע. אפשר לגרור את a ואת b." }),
      ...(rule === "simpson" ? { hint: "כל פרבולה עוברת דרך שלוש נקודות על הגרף, ולכן מספר החלקים זוגי" } : {}),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"]),
    { kind: "choice", label: "השיטה", value: ruleOf(s), options: Object.entries(RULES), set: (rule) => ({ ...s, rule }) },
    { kind: "slider", label: "מספר החלקים n", value: parts(s), text: String(parts(s)), min: ruleOf(s) === "simpson" ? 2 : 1, max: MOST, step: ruleOf(s) === "simpson" ? 2 : 1, set: (n) => ({ ...s, n }) },
  ],
  drag(s, id, px) {
    const p = view(s);
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    const least = p.step / 5;
    if (id === "a") return { ...s, a: Math.min(x, s.b - least) };
    return id === "b" ? { ...s, b: Math.max(x, s.a + least) } : s;
  },
  start: (s) => (parts(s) >= MOST ? { ...s, n: 2 } : s),
  step(s, dt) {
    const n = s.n + Math.max(1, s.n * 0.5) * dt;
    return n >= MOST ? { state: { ...s, n: MOST }, done: true } : { state: { ...s, n }, done: false };
  },
};
