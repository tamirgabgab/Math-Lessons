import { halves, iterate, METHODS, newtonNext, rootOf, secantNext, type Method } from "../numeric/roots";
import { pickExample, type Example } from "./examples";
import { axes, clipped, compile, curve, plane, planeOf, rounded, snap, type Compiled, type Plane } from "./plane";
import { dot, formula, INK, line, ltr, rect, text, type P } from "./svg";
import type { Sim } from "./types";

/** Four ways to a solution of f(x) = 0, one step at a time. `k` may be a fraction while playing. */
type State = { latex: string; a: number; b: number; x0: number; k: number; method: string; close: boolean; left: number; right: number };
const MOST = 12;
const WAYS: [string, string][] = [["bisection", METHODS.bisection], ["newton", METHODS.newton], ["secant", METHODS.secant], ["all", "כולן זו מול זו"]];
const EXAMPLES: Example<State>[] = [
  { title: "x³ − x − 1 = 0", state: { latex: "f(x)=x^3-x-1", a: 0.8, b: 2, x0: 2, left: 0.2, right: 2.3 } },
  { title: "cos x = x", state: { latex: "f(x)=\\cos x-x", a: 0, b: 1.5, x0: 0.1, left: -0.6, right: 2 } },
  { title: "x² = 2", state: { latex: "f(x)=x^2-2", a: 0.5, b: 2.5, x0: 2.5, left: -0.2, right: 2.8 } },
  { title: "e^x = 3x", state: { latex: "f(x)=e^x-3x", a: 0, b: 1, x0: 0, left: -0.4, right: 1.9 } },
  { title: "ניוטון נכנס למעגל", against: true, state: { latex: "f(x)=x^3-2x+2", a: -2.2, b: -1, x0: 0, method: "newton", left: -2.6, right: 1.8 } },
  { title: "ניוטון מתרחק", against: true, state: { latex: "f(x)=\\arctan x", a: -1.5, b: 2, x0: 1.45, method: "newton", left: -6, right: 6 } },
];
const steps = (s: State) => Math.min(MOST, Math.max(0, Math.floor(s.k + 1e-9)));

/** The approximations of a method after k steps, without the starting points. */
export function pathOf(c: Compiled, s: { a: number; b: number; x0: number }, method: Method, k: number): number[] {
  if (method === "bisection") return c.f(s.a) * c.f(s.b) <= 0 ? halves(c.f, s.a, s.b, k).map((h) => h.c) : [];
  if (method === "newton") return iterate(newtonNext(c.f, c.df), [s.x0], 0, k).xs.slice(1);
  return iterate(secantNext(c.f), [s.a, s.b], 0, k).xs.slice(2);
}
function view(s: State, c: Compiled): Plane {
  const k = steps(s);
  if (!s.close || s.method === "all" || k < 2) return plane(c.f, s.left, s.right);
  const root = c.f(s.a) * c.f(s.b) <= 0 ? rootOf(c.f, s.a, s.b) : NaN;
  const xs = [s.x0, ...pathOf(c, s, s.method as Method, k)];
  const far = Math.max(...(s.method === "bisection" ? halves(c.f, s.a, s.b, k).slice(-1).flatMap((h) => [h.a, h.b]) : xs.slice(-3)).map((x) => Math.abs(x - root)));
  const w = Math.max(far * 1.3, 1e-7);
  return Number.isFinite(w) && w < (s.right - s.left) / 2 ? plane(c.f, root - w, root + w) : plane(c.f, s.left, s.right);
}
const SUPER: Record<string, string> = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
/** A small error: 0.0012 or 6.8·10⁻⁶. */
export const errorText = (v: number) => ltr(v < 1e-13 ? "< 10⁻¹³" : v >= 1e-4 ? String(Number(v.toPrecision(3))) : v.toExponential(1).replace(/e(-\d+)$/, (_, e: string) => `·10${[...e].map((c) => SUPER[c]).join("")}`));
const COLORS: Record<string, string> = { bisection: INK.orange, newton: INK.blue, secant: INK.green };

export const rootsSim: Sim<State> = {
  id: "roots",
  title: "פתרון משוואה בקירוב",
  about: "חצייה, ניוטון-רפסון ומיתר מתקרבים צעד אחרי צעד לנקודה שבה הגרף חותך את ציר x, וגם שלושתן זו מול זו",
  play: "עושה עוד צעד ועוד צעד",
  initial: { latex: "f(x)=x^3-x-1", a: 0.8, b: 2, x0: 2, k: 2, method: "newton", close: false, left: 0.2, right: 2.3 },
  draw(s) {
    const c = compile(s.latex);
    const k = steps(s);
    const { f, df } = c;
    const crosses = f(s.a) * f(s.b) <= 0;
    const root = crosses ? rootOf(f, s.a, s.b) : NaN;
    if (s.method === "all") return race(s, c, k, root);
    const p = view(s, c);
    const [X, Y] = [(x: number) => Math.max(-3000, Math.min(3000, p.X(x))), (y: number) => Math.max(-3000, Math.min(3000, p.Y(y)))];
    const at = (x: number, y = f(x)): P => [X(x), Y(y)];
    const xs = pathOf(c, s, s.method as Method, k);
    const color = COLORS[s.method] ?? INK.blue;
    const y0 = p.Y(0);
    const drawn: string[] = [];
    const low = y0 > 330 ? -16 : 20;
    const name = (x: number, i: number, last: boolean) => (x > p.left && x < p.right && last ? text(p.X(x), y0 + low, `x${"₀₁₂₃₄₅₆₇₈₉"[i] ?? "ₙ"}`, { size: 17, bold: true, color }) : "");
    if (s.method === "bisection") {
      const now = halves(f, s.a, s.b, k + 1).slice(-1)[0];
      if (crosses && now) drawn.push(rect(X(now.a), p.box.y, Math.max(1.5, X(now.b) - X(now.a)), p.box.h, { color: "none", fill: INK.orange, opacity: 0.2 }), line([X(now.c), p.box.y], [X(now.c), p.box.y + p.box.h], { color: INK.orange, dashed: true, width: 2 }));
    } else {
      const list = s.method === "newton" ? [s.x0, ...xs] : [s.a, s.b, ...xs];
      const from = s.method === "newton" ? 0 : 1;
      for (let i = from; i < list.length - 1; i++) {
        const old = i < list.length - 2;
        const [x, next] = [list[i], list[i + 1]];
        const slope = s.method === "newton" ? df(x) : (f(x) - f(list[i - 1])) / (x - list[i - 1]);
        if (!Number.isFinite(slope)) continue;
        // the line goes from the graph to the axis, and a little past both
        const ends = s.method === "newton" ? [x, next] : [x, next, list[i - 1]];
        const [l, r] = [Math.min(...ends), Math.max(...ends)];
        const pad = (r - l) * 0.12;
        drawn.push(line(at(l - pad, f(x) + slope * (l - pad - x)), at(r + pad, f(x) + slope * (r + pad - x)), { color, width: old ? 1.3 : 2.6 }), line(at(next, 0), at(next), { color: INK.soft, dashed: true, width: 1.3 }), dot(at(next, 0), color, old ? 3 : 5));
      }
      drawn.push(...list.slice(0, -1).filter((x) => x > p.left && x < p.right).map((x) => dot(at(x), INK.line, 4)));
    }
    const list = s.method === "newton" ? [s.x0, ...xs] : s.method === "secant" ? [s.a, s.b, ...xs] : xs;
    const last = list[list.length - 1];
    const lost = s.method !== "bisection" && k >= 3 && Number.isFinite(root) && !(Math.abs(last - root) < Math.abs(list[0] - root));
    const inside = (x: number) => Math.max(p.left, Math.min(p.right, x));
    return {
      svg: [
        axes(p),
        clipped([...drawn, curve(f, p, INK.line), Number.isFinite(root) && root > p.left && root < p.right ? dot([p.X(root), y0], INK.red, 5) : ""].join("")),
        ...(s.method === "bisection" ? [text(p.X(inside(s.a)), y0 + low, "a", { size: 18, bold: true, color }), text(p.X(inside(s.b)), y0 + low, "b", { size: 18, bold: true, color })] : list.map((x, i) => name(x, i, i === list.length - 1 || (i === list.length - 2 && Math.abs(p.X(x) - p.X(last)) > 26)))),
        formula(34, 20, c.latex, INK.line, 19),
        text(604, 30, `צעד ${ltr(String(k))}`, { size: 17, bold: true, anchor: "end" }),
      ].join(""),
      handles: s.close && k >= 2 ? [] : s.method === "newton" ? [{ id: "x0", label: "נקודת ההתחלה", x: p.X(s.x0), y: y0, color: INK.blue }] : [{ id: "a", label: "הקצה a", x: p.X(s.a), y: y0, color }, { id: "b", label: "הקצה b", x: p.X(s.b), y: y0, color }],
      facts: [
        { id: "x", label: "הקירוב עכשיו", value: last === undefined ? "עוד אין" : rounded(last, 8) },
        ...(Number.isFinite(root) ? [{ id: "error", label: "המרחק מהפתרון", value: last === undefined ? "-" : errorText(Math.abs(last - root)) }, { id: "root", label: "הפתרון", value: rounded(root, 8) }] : []),
      ],
      ...(!crosses ? { note: "בקצות הקטע אין סימנים שונים, ולכן לא בטוח שיש בו פתרון. אפשר לגרור את a ואת b." } : lost ? { note: "הצעדים לא מתקרבים לפתרון. מנקודת התחלה אחרת, קרובה יותר, השיטה תעבוד." } : {}),
      hint: s.method === "newton" ? "גוררים את נקודת ההתחלה. בכל צעד המשיק מחליף את הגרף" : s.method === "secant" ? "המיתר דרך שני הקירובים האחרונים מחליף את הגרף" : "תמיד ממשיכים עם החצי שבו הסימן מתחלף",
    };
  },
  controls: (s) => [
    pickExample(s, EXAMPLES, ["latex"]),
    { kind: "choice", label: "השיטה", value: s.method, options: WAYS, set: (method) => ({ ...s, method, k: method === "all" ? 6 : 0 }) },
    { kind: "button", label: "צעד אחד", apply: () => ({ ...s, k: Math.min(MOST, steps(s) + 1) }) },
    { kind: "button", label: "מהתחלה", apply: () => ({ ...s, k: 0 }) },
    ...(s.method === "all" ? [] : [{ kind: "check" as const, label: "התקרבות לפתרון", value: s.close, set: (close: boolean) => ({ ...s, close }) }]),
  ],
  drag(s, id, px) {
    const p = view(s, compile(s.latex));
    const x = Math.min(s.right, Math.max(s.left, snap(p.toX(px), p)));
    const least = p.step / 5;
    if (id === "x0") return { ...s, x0: x, k: Math.min(s.k, 2) };
    if (id === "a") return { ...s, k: 0, a: Math.min(x, s.b - least) };
    return id === "b" ? { ...s, k: 0, b: Math.max(x, s.a + least) } : s;
  },
  start: (s) => (steps(s) >= 8 ? { ...s, k: 0 } : s),
  step: (s, dt) => (s.k + 0.9 * dt >= 8 ? { state: { ...s, k: 8 }, done: true } : { state: { ...s, k: s.k + 0.9 * dt }, done: false }),
};
/** The errors of all the methods, as the number of correct digits after each step. */
function race(s: State, c: Compiled, k: number, root: number) {
  const p = planeOf(-0.6, MOST + 0.5, -1.5, 15);
  const lists = (["bisection", "newton", "secant"] as const).map((m) => ({ m, xs: pathOf(c, s, m, MOST) }));
  const digits = (x: number) => Math.max(-1.4, Math.min(14, -Math.log10(Math.abs(x - root) || 1e-14)));
  return {
    svg: [
      axes(p),
      ...(Number.isFinite(root) ? lists.map(({ m, xs }) => {
        const points = Array.from({ length: k }, (_, i) => xs[Math.min(i, xs.length - 1)]).map((x, i): P => [p.X(i + 1), p.Y(digits(x))]);
        return points.slice(1).map((q, i) => line(points[i], q, { color: COLORS[m], width: 3 })).join("") + points.map((q) => dot(q, COLORS[m], 4.5)).join("");
      }) : []),
      ...lists.map(({ m }, i) => text(60, 30 + i * 24, METHODS[m], { size: 16, bold: true, color: COLORS[m], anchor: "start" })),
      text(604, 350, "מספר הצעד", { size: 14, color: INK.soft, anchor: "end" }),
      text(604, 30, "ספרות נכונות אחרי הנקודה", { size: 15, color: INK.soft, anchor: "end" }),
    ].join(""),
    handles: [],
    facts: Number.isFinite(root) ? [
      { id: "root", label: "הפתרון", value: rounded(root, 8) },
      ...lists.map(({ m, xs }) => { const n = xs.findIndex((x) => Math.abs(x - root) < 1e-4); return { id: m, label: `${METHODS[m]}: צעדים עד לדיוק ${ltr("0.0001")}`, value: n >= 0 ? String(n + 1) : `יותר מ-${MOST}` }; }),
    ] : [],
    ...(Number.isFinite(root) ? {} : { note: "בקצות הקטע אין סימנים שונים, ולכן אין פתרון להשוות אליו." }),
    hint: "החצייה מוסיפה ספרה נכונה בערך כל 3 צעדים. אצל ניוטון מספר הספרות הנכונות בערך מוכפל בכל צעד",
  };
}
