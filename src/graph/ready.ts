import type { FunctionList, Slider } from "./list";
import type { GraphSeed } from "./seed";

const r = String.raw;
type S = [name: string, value: number, min: number, max: number, step?: number];

export interface ReadyGraph {
  id: string;
  title: string;
  group: string;
  /** Desmos LaTeX, sent as it is. */
  rows: string[];
  sliders: S[];
  bounds?: GraphSeed["bounds"];
}

const f = r`f\left(x\right)`;
const wide = { left: -10, right: 10, bottom: -6, top: 6 };

export const READY: ReadyGraph[] = [
  { id: "line", title: "ישר", group: "פונקציות עם מחוונים", rows: [r`y=mx+b`], sliders: [["m", 1, -5, 5], ["b", 0, -8, 8]] },
  { id: "parabola", title: "פרבולה", group: "פונקציות עם מחוונים", rows: [r`y=ax^{2}+bx+c`, r`\left(-\frac{b}{2a},c-\frac{b^{2}}{4a}\right)`], sliders: [["a", 1, -4, 4], ["b", 0, -8, 8], ["c", 0, -8, 8]] },
  { id: "vertex", title: "פרבולה לפי קדקוד", group: "פונקציות עם מחוונים", rows: [r`y=a\left(x-p\right)^{2}+k`, r`\left(p,k\right)`], sliders: [["a", 1, -4, 4], ["p", 1, -8, 8], ["k", -2, -8, 8]] },
  { id: "moves", title: "הזזה, מתיחה ושיקוף", group: "פונקציות עם מחוונים", rows: [r`${f}=x^{3}-3x`, r`y=af\left(b\left(x-p\right)\right)+k`], sliders: [["a", 1, -3, 3], ["b", 1, -3, 3], ["p", 0, -6, 6], ["k", 0, -6, 6]] },
  { id: "abs", title: "ערך מוחלט", group: "פונקציות עם מחוונים", rows: [r`y=a\left|x-p\right|+k`], sliders: [["a", 1, -4, 4], ["p", 0, -8, 8], ["k", 0, -8, 8]] },
  { id: "rational", title: "היפרבולה עם אסימפטוטות", group: "פונקציות עם מחוונים", rows: [r`y=\frac{a}{x-p}+k`, r`x=p`, r`y=k`], sliders: [["a", 2, -6, 6], ["p", 1, -6, 6], ["k", 1, -6, 6]] },
  { id: "sine", title: "גל סינוס", group: "פונקציות עם מחוונים", rows: [r`y=a\sin\left(bx+c\right)+d`], sliders: [["a", 2, -5, 5], ["b", 1, 0, 6], ["c", 0, -3.14, 3.14], ["d", 0, -4, 4]] },
  { id: "exponential", title: "מעריכית ולוגריתם", group: "פונקציות עם מחוונים", rows: [r`y=a^{x}`, r`y=\frac{\ln\left(x\right)}{\ln\left(a\right)}`, r`y=x`], sliders: [["a", 2, 0.1, 5]] },
  { id: "circle", title: "מעגל", group: "אנליטית", rows: [r`\left(x-a\right)^{2}+\left(y-b\right)^{2}=R^{2}`, r`\left(a,b\right)`], sliders: [["a", 1, -6, 6], ["b", 1, -6, 6], ["R", 3, 0.5, 6]] },
  { id: "circle-line", title: "ישר ומעגל", group: "אנליטית", rows: [r`x^{2}+y^{2}=R^{2}`, r`y=mx+b`], sliders: [["R", 3, 0.5, 6], ["m", 1, -5, 5], ["b", 2, -8, 8]] },
  { id: "ellipse", title: "אליפסה ומוקדים", group: "אנליטית", rows: [r`\frac{x^{2}}{a^{2}}+\frac{y^{2}}{b^{2}}=1`, r`\left(\sqrt{a^{2}-b^{2}},0\right)`, r`\left(-\sqrt{a^{2}-b^{2}},0\right)`], sliders: [["a", 5, 1, 8], ["b", 3, 1, 8]] },
  { id: "canonical", title: "פרבולה, מוקד ומדריך", group: "אנליטית", rows: [r`y^{2}=2px`, r`\left(\frac{p}{2},0\right)`, r`x=-\frac{p}{2}`], sliders: [["p", 2, -6, 6]] },
  { id: "tangent", title: "משיק שנע על הגרף", group: "חדו״א", rows: [r`${f}=x^{3}-3x`, r`y=f'\left(t\right)\left(x-t\right)+f\left(t\right)`, r`\left(t,f\left(t\right)\right)`], sliders: [["t", 0.5, -3, 3]], bounds: { left: -5, right: 5, bottom: -6, top: 6 } },
  { id: "derivative", title: "פונקציה ונגזרותיה", group: "חדו״א", rows: [r`${f}=x^{3}-3x`, r`y=f'\left(x\right)`, r`y=f''\left(x\right)`], sliders: [], bounds: { left: -5, right: 5, bottom: -6, top: 6 } },
  { id: "area", title: "שטח בין גרפים", group: "חדו״א", rows: [r`${f}=4-x^{2}`, r`g\left(x\right)=x+2`, r`g\left(x\right)\le y\le f\left(x\right)\left\{a\le x\le b\right\}`], sliders: [["a", -2, -4, 4], ["b", 1, -4, 4]], bounds: { left: -6, right: 6, bottom: -3, top: 6 } },
  { id: "accumulate", title: "פונקציית השטח הצובר", group: "חדו״א", rows: [r`${f}=\cos\left(x\right)`, r`y=\int_{a}^{x}f\left(t\right)dt`], sliders: [["a", 0, -6, 6]] },
  { id: "taylor", title: "טיילור של סינוס", group: "חדו״א", rows: [r`y=\sin\left(x\right)`, r`y=\sum_{n=0}^{N}\frac{\left(-1\right)^{n}x^{2n+1}}{\left(2n+1\right)!}`], sliders: [["N", 1, 0, 10, 1]] },
  { id: "polar", title: "פרח בקואורדינטות קוטביות", group: "חדו״א", rows: [r`r=a\cos\left(n\theta\right)`], sliders: [["a", 4, 1, 6], ["n", 3, 1, 8, 1]] },
  { id: "normal", title: "התפלגות נורמלית", group: "הסתברות", rows: [r`${f}=\frac{1}{s\sqrt{2\pi}}e^{-\frac{\left(x-m\right)^{2}}{2s^{2}}}`, r`0\le y\le f\left(x\right)\left\{a\le x\le b\right\}`], sliders: [["m", 0, -4, 4], ["s", 1, 0.3, 4], ["a", -1, -8, 8], ["b", 1, -8, 8]], bounds: { left: -6, right: 6, bottom: -0.1, top: 0.7 } },
  { id: "exp-density", title: "צפיפות מעריכית", group: "הסתברות", rows: [r`${f}=k e^{-kx}\left\{x\ge0\right\}`, r`0\le y\le f\left(x\right)\left\{0\le x\le b\right\}`], sliders: [["k", 1, 0.1, 4], ["b", 1, 0, 8]], bounds: { left: -1, right: 7, bottom: -0.2, top: 1.5 } },
];

const COLORS = ["#2d70b3", "#c74440", "#388c46", "#6042a6"];
export function readyList({ id, rows, sliders }: ReadyGraph): FunctionList {
  return {
    rows: rows.map((latex, i) => ({ id: `${id}-${i}`, latex, source: latex, color: COLORS[i % COLORS.length] })),
    sliders: sliders.map(([name, value, min, max, step]): Slider => ({ name, value: String(value), min: String(min), max: String(max), ...(step ? { step: String(step) } : {}) })),
    from: [],
  };
}
export const boundsOf = (g: ReadyGraph) => g.bounds ?? wide;
