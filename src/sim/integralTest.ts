import { analyseIntegral } from "../analysis/improper";
import { quad } from "../analysis/quadrature";
import { analyseSeries } from "../analysis/series";
import { substitute, variable } from "../investigate/expr";
import { pickExample, type Example } from "./examples";
import { type Box, axes, clipped, compile, curve, exactly, planeOf, rounded, type Compiled } from "./plane";
import { dot, formula, INK, poly, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** The terms are f(1), f(2), …; `n` may be a fraction while playing. */
type State = { latex: string; n: number; side: string };

export const MOST_TERMS = 40;
const EXAMPLES: Example<State>[] = [
  { title: "1/x, הטור ההרמוני", state: { latex: "f(x)=\\frac{1}{x}", side: "above", n: 4 } },
  { title: "1/x²", state: { latex: "f(x)=\\frac{1}{x^2}", side: "below", n: 4 } },
  { title: "1/√x", state: { latex: "f(x)=\\frac{1}{\\sqrt{x}}", side: "above", n: 4 } },
  { title: "כל האיברים 0, והאינטגרל לא", against: true, state: { latex: "f(x)=\\sin^2\\left(\\pi x\\right)", side: "above", n: 4 } },
];
const SIDES = [["above", "המלבנים מעל הגרף"], ["below", "המלבנים מתחת לגרף"]] as const;
const count = (s: State) => Math.min(MOST_TERMS, Math.max(1, Math.floor(s.n + 1e-9)));

export type Answer = "converges" | "diverges" | null;
interface Known { series: Answer; integral: Answer; falls: boolean }
const known = new Map<string, Known>();
/** What happens at infinity, decided by the tools of calculus 1 and not by the partial sums. */
export function verdicts(latex: string): Known {
  let v = known.get(latex);
  if (!v) {
    if (known.size > 200) known.clear();
    const c = compile(latex);
    const word = (x: string): Answer => (x === "diverges" ? "diverges" : x === "unknown" || x === "proper" ? null : "converges");
    const attempt = (fn: () => Answer) => { try { return fn(); } catch { return null; } };
    const series = attempt(() => word(analyseSeries(substitute(c.expr, c.v, variable("n")), 1).verdict));
    let integral = attempt(() => word(analyseIntegral(c.expr, c.v, 1, Infinity).verdict));
    if (integral === null && repeats(c)) integral = "diverges";
    // decreasing and positive, at least from some point on
    let rises = 0;
    for (let i = 1; i <= 6000; i++) { const x = 1 + i / 100; if (!(c.f(x) >= 0 && c.f(x) <= c.f(x - 0.01) + 1e-13)) rises = x; }
    known.set(latex, (v = { series, integral, falls: rises < 30 }));
  }
  return v;
}
/** f(x + 1) = f(x) ≥ 0 and it isn't 0: every unit adds the same area. */
function repeats({ f }: Compiled): boolean {
  const xs = Array.from({ length: 60 }, (_, i) => 1 + ((i * 0.618034 * 37) % 23));
  return xs.every((x) => f(x) >= -1e-12 && Math.abs(f(x + 1) - f(x)) < 1e-9) && quad(f, 1, 2) > 1e-6;
}

export function compareSums(s: State): { sum: number; area: number; to: number } {
  const { f } = compile(s.latex);
  const n = count(s);
  const to = s.side === "below" ? n : n + 1;
  let sum = 0;
  for (let k = 1; k <= n; k++) sum += f(k);
  let area = 0;
  for (let k = 1; k < to; k++) area += quad(f, k, k + 1);
  return { sum, area, to };
}

const PICTURE: Box = { x: 24, y: 66, w: 592, h: 294 };
const TEXT: Record<string, string> = { converges: "מתכנס", diverges: "מתבדר" };

export const integralTest: Sim<State> = {
  id: "integral-test",
  title: "מבחן האינטגרל",
  about: "כל איבר של הטור הוא מלבן ברוחב 1. כשהפונקציה חיובית ויורדת, הטור והאינטגרל מתכנסים יחד או מתבדרים יחד",
  play: "מוסיף איברים",
  initial: { latex: "f(x)=\\frac{1}{x}", n: 4, side: "above" },
  draw(s) {
    const c = compile(s.latex);
    const n = count(s);
    const below = s.side === "below";
    const right = Math.max(6, n + 1.6);
    const ys = [...Array.from({ length: 400 }, (_, i) => c.f(1 + ((right - 1) * i) / 399)), ...Array.from({ length: n }, (_, i) => c.f(i + 1))].filter(Number.isFinite);
    const [low, high] = [Math.min(0, ...ys), Math.max(...ys, 0) || 1];
    const p = planeOf(-right * 0.03, right, low - (high - low) * 0.09, high + (high - low) * 0.08, PICTURE);
    const v = verdicts(s.latex);
    const { sum, area, to } = compareSums(s);
    const ok = Number.isFinite(sum) && Number.isFinite(area);
    const shade: P[] = Array.from({ length: 301 }, (_, i) => { const x = 1 + ((to - 1) * i) / 300; return [p.X(x), p.Y(c.f(x) || 0)]; });
    return {
      svg: [
        axes(p),
        clipped([
          to > 1 ? poly([[p.X(1), p.Y(0)], ...shade, [p.X(to), p.Y(0)]], { color: "none", fill: INK.green, opacity: 0.3 }, true) : "",
          ...Array.from({ length: n }, (_, i) => {
            const [k, y] = [i + 1, c.f(i + 1)];
            const x = below ? k - 1 : k;
            return Number.isFinite(y) ? rect(p.X(x), Math.min(p.Y(0), p.Y(y)), p.X(1) - p.X(0), Math.abs(p.Y(y) - p.Y(0)), { color: INK.blue, fill: INK.blue, opacity: 0.16, width: 1.8 }) : "";
          }),
          curve(c.f, p, INK.soft, Math.max(0.02, p.left), 1),
          curve(c.f, p, INK.line, 1, right),
        ].join(""), PICTURE),
        ...Array.from({ length: n }, (_, i) => (Number.isFinite(c.f(i + 1)) ? dot([p.X(i + 1), p.Y(c.f(i + 1))], INK.blue, n > 20 ? 3 : 4.5) : "")),
        formula(30, 8, c.latex, INK.line, 19),
        text(610, 18, "שטח המלבנים הוא סכום האיברים", { size: 15, color: INK.blue, anchor: "end" }),
        text(610, 42, "השטח מתחת לגרף", { size: 15, color: INK.green, anchor: "end" }),
      ].join(""),
      handles: [],
      facts: ok
        ? [
            { id: "sum", label: `סכום ${n === 1 ? "האיבר הראשון" : `\u2066${n}\u2069 האיברים הראשונים`}`, value: rounded(sum) },
            { id: "area", label: `האינטגרל מ-1 עד \u2066${to}\u2069`, value: exactly(area) },
            { id: "series", label: "הטור", value: v.series ? TEXT[v.series] : "לא הוכרע" },
            { id: "integral", label: "האינטגרל עד אינסוף", value: v.integral ? TEXT[v.integral] : "לא הוכרע" },
          ]
        : [],
      ...(!ok ? { note: "הפונקציה צריכה להיות מוגדרת וחסומה לכל x מ-1 והלאה." } : v.falls ? {} : { note: "הפונקציה לא חיובית ויורדת, ולכן המבחן לא חל: הטור והאינטגרל יכולים להתנהג אחרת." }),
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"]),
    { kind: "choice", label: "המלבנים", value: s.side === "below" ? "below" : "above", options: SIDES, set: (side) => ({ ...s, side }) },
    { kind: "slider", label: "מספר האיברים n", value: count(s), text: String(count(s)), min: 1, max: MOST_TERMS, step: 1, set: (n) => ({ ...s, n }) },
  ],
  drag: (s) => s,
  start: (s) => (count(s) >= MOST_TERMS ? { ...s, n: 1 } : s),
  step(s, dt) {
    const n = s.n + (1 + s.n * 0.2) * dt;
    return n >= MOST_TERMS ? { state: { ...s, n: MOST_TERMS }, done: true } : { state: { ...s, n }, done: false };
  },
};
