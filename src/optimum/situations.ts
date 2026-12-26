import { parseExpr, type Expr } from "../investigate/expr";
import { nice } from "../draw/nice";
import { INK, line, path, poly, rect, text, type P } from "../sim/svg";

/** The word problems whose answer is a maximum or a minimum. Each one is a function of one variable and a picture. */
export type SituationId = "parabola" | "box" | "fence" | "circle" | "triangle" | "cone" | "sphere" | "can" | "distance" | "segment" | "axes";
export interface Param {
  label: string;
  initial: number;
  min: number;
  max: number;
  step: number;
}
export interface Built {
  /** Our own wording. */
  story: string;
  /** What x is. */
  x: string;
  /** The open interval of x. */
  from: number;
  to: number;
  /** How the other sizes are written with x. */
  links: { why: string; latex: string }[];
  /** The name of what is looked for, and its function. */
  name: string;
  f: Expr;
  /** Something with the same extremum that is easier to differentiate (d² for a distance). */
  instead?: { name: string; f: Expr; why: string; back: (y: number) => number; backWhy: string };
  /** The other sizes at x. */
  sizes: (x: number) => { label: string; symbol: string; value: number }[];
  /** Where the graph of an infinite interval is cut. */
  view: [number, number];
  picture: (x: number) => { svg: string; handle: P };
  /** The x of a place on the picture. */
  read: (px: number, py: number) => number;
}
export interface Situation {
  id: SituationId;
  title: string;
  goal: "max" | "min";
  /** "השטח", "הנפח" — what is written next to its value. */
  what: string;
  params: Param[];
  /** Why these numbers don't work, or null. */
  wrong?: (p: number[]) => string | null;
  build: (p: number[]) => Built;
}

const n = (v: number) => nice(v).latex;
const e = (s: string) => parseExpr(s);
/** A number inside an expression. */
const q = (v: number) => (v < 0 ? `(${v})` : String(v));

/** The part of the picture that the shape has. */
export const FRAME = { x: 24, y: 40, w: 270, h: 300 };
/** Fits a rectangle of the world into the frame, with the same scale both ways. */
function fit(left: number, right: number, bottom: number, top: number) {
  const k = Math.min(FRAME.w / (right - left), FRAME.h / (top - bottom));
  const [ox, oy] = [FRAME.x + (FRAME.w - k * (right - left)) / 2, FRAME.y + (FRAME.h - k * (top - bottom)) / 2];
  const at = (x: number, y: number): P => [ox + (x - left) * k, oy + (top - y) * k];
  return { k, at, X: (px: number) => left + (px - ox) / k, Y: (py: number) => top - (py - oy) / k };
}
const label = ([x, y]: P, s: string, color: string = INK.red) => text(x, y, s, { size: 17, bold: true, color });
const FILL = { color: INK.blue, fill: INK.blue, opacity: 0.25, width: 2.5 };
const graphOf = (at: (x: number, y: number) => P, f: (x: number) => number, a: number, b: number, color: string = INK.line) => poly(Array.from({ length: 81 }, (_, i) => { const x = a + ((b - a) * i) / 80; return at(x, f(x)); }), { color, width: 2.5 });
const ellipse = ([x, y]: P, rx: number, ry: number, color: string, dashed = false) => path(`M${(x - rx).toFixed(1)} ${y.toFixed(1)}a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(2 * rx).toFixed(1)} 0a${rx.toFixed(1)} ${ry.toFixed(1)} 0 1 0 ${(-2 * rx).toFixed(1)} 0`, { color, width: 1.8, dashed });
/** A cylinder that is seen from the side. */
function cylinder(top: P, bottom: P, r: number) {
  const flat = r * 0.24;
  return rect(top[0] - r, top[1], 2 * r, bottom[1] - top[1], { ...FILL, color: "none" })
    + line([top[0] - r, top[1]], [top[0] - r, bottom[1]], { color: INK.blue, width: 2.5 }) + line([top[0] + r, top[1]], [top[0] + r, bottom[1]], { color: INK.blue, width: 2.5 })
    + ellipse(top, r, flat, INK.blue) + ellipse(bottom, r, flat, INK.blue);
}
const param = (name: string, initial: number, min: number, max: number, step = 1): Param => ({ label: name, initial, min, max, step });

/** Solids of revolution are not in the program of 4 units. */
export const BEYOND_FOUR: readonly SituationId[] = ["cone", "sphere", "can"];

export const SITUATIONS: Situation[] = [
  {
    id: "parabola", title: "מלבן מתחת לפרבולה", goal: "max", what: "השטח", params: [param("גובה הפרבולה", 12, 1, 27)],
    build: ([c]) => ({
      story: `נתונה הפרבולה $y=${n(c)}-x^2$. בין הפרבולה לציר ה-$x$ חסום מלבן, כך ששני קדקודים שלו על הציר ושניים על הפרבולה. מה השטח הגדול ביותר של המלבן?`,
      x: "שיעור ה-x של הקדקוד הימני", from: 0, to: Math.sqrt(c), view: [0, Math.sqrt(c)],
      links: [{ why: "הפרבולה סימטרית, ולכן הבסיס הוא", latex: "2x" }, { why: "הקדקוד העליון על הפרבולה, ולכן הגובה הוא", latex: `y=${n(c)}-x^{2}` }],
      name: "S", f: e(`2*x*(${q(c)}-x^2)`),
      sizes: (x) => [{ label: "הבסיס", symbol: "2x", value: 2 * x }, { label: "הגובה", symbol: "y", value: c - x * x }],
      ...(() => {
        const w = Math.sqrt(c) * 1.15;
        // the axes don't have the same scale: the parabola would be too narrow
        const X = (x: number) => FRAME.x + ((x + w) / (2 * w)) * FRAME.w;
        const Y = (y: number) => FRAME.y + 20 + ((c - y) / (c * 1.1)) * (FRAME.h - 30);
        const at = (x: number, y: number): P => [X(x), Y(y)];
        return {
          picture: (x: number) => ({
            svg: line(at(-w, 0), at(w, 0), { color: INK.soft }) + line(at(0, -c * 0.06), at(0, c * 1.06), { color: INK.soft })
              + poly([at(-x, 0), at(-x, c - x * x), at(x, c - x * x), at(x, 0)], FILL, true) + graphOf(at, (t) => c - t * t, -w * 0.94, w * 0.94) + label([X(x / 2), Y(0) + 16], "x"),
            handle: at(x, c - x * x),
          }),
          read: (px: number) => ((px - FRAME.x) / FRAME.w) * 2 * w - w,
        };
      })(),
    }),
  },
  {
    id: "box", title: "קופסה פתוחה מקרטון", goal: "max", what: "הנפח", params: [param("אורך הקרטון", 24, 2, 60), param("רוחב הקרטון", 9, 2, 60)],
    build: ([a, b]) => {
      const { at, k, X } = fit(0, a, 0, b);
      return {
        story: `מדף קרטון במידות $${n(a)}\\times ${n(b)}$ ס״מ גוזרים ריבועים שווים בארבע הפינות, ומקפלים את הדפנות כלפי מעלה לקופסה פתוחה. איזה ריבוע צריך לגזור כדי שהנפח יהיה הגדול ביותר?`,
        x: "צלע הריבוע שגוזרים", from: 0, to: Math.min(a, b) / 2, view: [0, Math.min(a, b) / 2],
        links: [{ why: "מכל צד יורדים שני ריבועים, ולכן מידות הבסיס הן", latex: `${n(a)}-2x,\\qquad ${n(b)}-2x` }, { why: "הגובה של הקופסה הוא צלע הריבוע", latex: "h=x" }],
        name: "V", f: e(`x*(${q(a)}-2*x)*(${q(b)}-2*x)`),
        sizes: (x) => [{ label: "אורך הבסיס", symbol: `${n(a)}-2x`, value: a - 2 * x }, { label: "רוחב הבסיס", symbol: `${n(b)}-2x`, value: b - 2 * x }],
        picture: (x) => {
          const [l, t] = at(0, b);
          const s = x * k;
          return {
            svg: rect(l, t, a * k, b * k, { color: INK.line, width: 2 }) + rect(l + s, t + s, a * k - 2 * s, b * k - 2 * s, { ...FILL, dashed: true })
              + [[l, t], [l + a * k - s, t], [l, t + b * k - s], [l + a * k - s, t + b * k - s]].map(([u, v]) => rect(u, v, s, s, { color: INK.red, fill: INK.red, opacity: 0.2, width: 1.5 })).join("") + label([l + s / 2, t - 12], "x"),
            handle: at(x, b - x),
          };
        },
        read: (px) => X(px),
      };
    },
  },
  {
    id: "fence", title: "גדר ליד קיר", goal: "max", what: "השטח", params: [param("אורך הגדר", 40, 4, 200)],
    build: ([L]) => {
      const { at, X } = fit(-L * 0.12, L * 0.62, -L * 0.05, L * 1.02);
      return {
        story: `ברשותנו גדר באורך $${n(L)}$ מטר. רוצים לתחום חצר מלבנית ליד קיר ישר, כך שלאורך הקיר לא צריך גדר. מה השטח הגדול ביותר של החצר?`,
        x: "אורך הצלע שמאונכת לקיר", from: 0, to: L / 2, view: [0, L / 2],
        links: [{ why: "הגדר מכסה שתי צלעות מאונכות לקיר וצלע אחת שמקבילה לו", latex: `2x+y=${n(L)}` }, { why: "מבודדים את $y$", latex: `y=${n(L)}-2x` }],
        name: "S", f: e(`x*(${q(L)}-2*x)`),
        sizes: (x) => [{ label: "הצלע שמקבילה לקיר", symbol: "y", value: L - 2 * x }],
        picture: (x) => {
          const y = L - 2 * x;
          return {
            svg: rect(at(-L * 0.06, L)[0], at(0, L)[1], at(0, 0)[0] - at(-L * 0.06, 0)[0], at(0, 0)[1] - at(0, L)[1], { color: INK.soft, fill: INK.soft, opacity: 0.5, width: 1 })
              + poly([at(0, y), at(x, y), at(x, 0), at(0, 0)], FILL, true) + label([at(x / 2, 0)[0], at(0, 0)[1] + 14], "x") + label([at(x, 0)[0] + 14, at(0, y / 2)[1]], "y", INK.blue),
            handle: at(x, y),
          };
        },
        read: (px) => X(px),
      };
    },
  },
  {
    id: "circle", title: "מלבן חסום במעגל", goal: "max", what: "השטח", params: [param("רדיוס המעגל", 5, 1, 20)],
    build: ([R]) => {
      const { at, k, X } = fit(-R * 1.05, R * 1.05, -R * 1.05, R * 1.05);
      return {
        story: `במעגל שרדיוסו $${n(R)}$ חסום מלבן. מה השטח הגדול ביותר של המלבן?`,
        x: "אחת מצלעות המלבן", from: 0, to: 2 * R, view: [0, 2 * R],
        links: [{ why: "האלכסון של מלבן חסום הוא קוטר, ולכן לפי פיתגורס", latex: `x^{2}+y^{2}=${n(4 * R * R)}` }, { why: "מבודדים את $y$. הוא חיובי", latex: `y=\\sqrt{${n(4 * R * R)}-x^{2}}` }],
        name: "S", f: e(`x*sqrt(${q(4 * R * R)}-x^2)`),
        instead: { name: "S^{2}", f: e(`${q(4 * R * R)}*x^2-x^4`), why: "השטח חיובי, ולכן הוא הגדול ביותר כאשר הריבוע שלו הגדול ביותר. כך גוזרים בלי שורש", back: Math.sqrt, backWhy: "חוזרים לשטח" },
        sizes: (x) => [{ label: "הצלע השנייה", symbol: "y", value: Math.sqrt(Math.max(0, 4 * R * R - x * x)) }],
        picture: (x) => {
          const y = Math.sqrt(Math.max(0, 4 * R * R - x * x));
          const c = at(0, 0);
          return {
            svg: ellipse(c, R * k, R * k, INK.line) + poly([at(-x / 2, -y / 2), at(-x / 2, y / 2), at(x / 2, y / 2), at(x / 2, -y / 2)], FILL, true) + line(at(-x / 2, -y / 2), at(x / 2, y / 2), { color: INK.soft, dashed: true, width: 1.5 })
              + label([c[0], at(0, -y / 2)[1] + 14], "x") + label([at(-x / 2, 0)[0] + 13, c[1]], "y", INK.blue),
            handle: at(x / 2, y / 2),
          };
        },
        read: (px) => 2 * X(px),
      };
    },
  },
  {
    id: "triangle", title: "מלבן במשולש ישר זווית", goal: "max", what: "השטח", params: [param("ניצב אופקי", 8, 1, 40), param("ניצב אנכי", 6, 1, 40)],
    build: ([a, b]) => {
      const { at, X } = fit(-a * 0.06, a * 1.04, -b * 0.08, b * 1.04);
      return {
        story: `במשולש ישר זווית שניצביו $${n(a)}$ ו-$${n(b)}$ חסום מלבן: קדקוד אחד בזווית הישרה, שתי צלעות על הניצבים, והקדקוד שמולן על היתר. מה השטח הגדול ביותר של המלבן?`,
        x: "הצלע שעל הניצב האופקי", from: 0, to: a, view: [0, a],
        links: [{ why: "המשולש הקטן שמעל היתר דומה למשולש הגדול", latex: `\\frac{y}{${n(b)}}=\\frac{${n(a)}-x}{${n(a)}}` }, { why: "מבודדים את $y$", latex: `y=\\frac{${n(b)}\\left(${n(a)}-x\\right)}{${n(a)}}` }],
        name: "S", f: e(`${q(b)}*x*(${q(a)}-x)/${q(a)}`),
        sizes: (x) => [{ label: "הצלע השנייה", symbol: "y", value: (b * (a - x)) / a }],
        picture: (x) => {
          const y = (b * (a - x)) / a;
          return {
            svg: poly([at(0, 0), at(a, 0), at(0, b)], { width: 2.5 }, true) + poly([at(0, 0), at(x, 0), at(x, y), at(0, y)], FILL, true) + label([at(x / 2, 0)[0], at(0, 0)[1] + 14], "x") + label([at(x, 0)[0] - 13, at(0, y / 2)[1]], "y", INK.blue),
            handle: at(x, y),
          };
        },
        read: (px) => X(px),
      };
    },
  },
  {
    id: "cone", title: "גליל בתוך חרוט", goal: "max", what: "הנפח", params: [param("רדיוס החרוט", 6, 1, 20), param("גובה החרוט", 9, 1, 40)],
    build: ([R, H]) => {
      const { at, k, X } = fit(-R * 1.05, R * 1.05, -R * 0.3, H * 1.03);
      return {
        story: `בחרוט שרדיוס בסיסו $${n(R)}$ וגובהו $${n(H)}$ חסום גליל, כך שבסיסו על בסיס החרוט. מה הנפח הגדול ביותר של הגליל?`,
        x: "רדיוס הגליל", from: 0, to: R, view: [0, R],
        links: [{ why: "חתך דרך הציר: דמיון משולשים", latex: `\\frac{h}{${n(H)}}=\\frac{${n(R)}-x}{${n(R)}}` }, { why: "מבודדים את $h$", latex: `h=\\frac{${n(H)}\\left(${n(R)}-x\\right)}{${n(R)}}` }],
        name: "V", f: e(`${q(H)}*π*x^2*(${q(R)}-x)/${q(R)}`),
        sizes: (x) => [{ label: "גובה הגליל", symbol: "h", value: (H * (R - x)) / R }],
        picture: (x) => {
          const h = (H * (R - x)) / R;
          return {
            svg: line(at(-R, 0), at(0, H), { width: 2.5 }) + line(at(R, 0), at(0, H), { width: 2.5 }) + ellipse(at(0, 0), R * k, R * k * 0.24, INK.line)
              + cylinder(at(0, h), at(0, 0), x * k) + line(at(0, 0), at(x, 0), { color: INK.red, width: 2.5 }) + label([at(x / 2, 0)[0], at(0, 0)[1] + 13], "x") + label([at(-x, 0)[0] + 14, at(0, h / 2)[1]], "h", INK.blue),
            handle: at(x, h),
          };
        },
        read: (px) => X(px),
      };
    },
  },
  {
    id: "sphere", title: "גליל בתוך כדור", goal: "max", what: "הנפח", params: [param("רדיוס הכדור", 6, 1, 20)],
    build: ([R]) => {
      const { at, k, Y } = fit(-R * 1.05, R * 1.05, -R * 1.05, R * 1.05);
      return {
        story: `בכדור שרדיוסו $${n(R)}$ חסום גליל. מה הנפח הגדול ביותר של הגליל?`,
        x: "חצי מגובה הגליל (המרחק ממרכז הכדור לבסיס)", from: 0, to: R, view: [0, R],
        links: [{ why: "משולש ישר זווית בין מרכז הכדור, מרכז הבסיס ונקודה על שפת הבסיס", latex: `r^{2}+x^{2}=${n(R * R)}` }, { why: "בנוסחת הנפח צריך רק את $r^2$, ולכן אין צורך בשורש", latex: `r^{2}=${n(R * R)}-x^{2},\\qquad h=2x` }],
        name: "V", f: e(`2*π*x*(${q(R * R)}-x^2)`),
        sizes: (x) => [{ label: "רדיוס הגליל", symbol: "r", value: Math.sqrt(Math.max(0, R * R - x * x)) }, { label: "גובה הגליל", symbol: "h", value: 2 * x }],
        picture: (x) => {
          const r = Math.sqrt(Math.max(0, R * R - x * x));
          return {
            svg: ellipse(at(0, 0), R * k, R * k, INK.line) + cylinder(at(0, x), at(0, -x), r * k) + line(at(0, 0), at(0, x), { color: INK.red, width: 2.5 }) + line(at(0, 0), at(r, x), { color: INK.soft, dashed: true, width: 1.5 })
              + label([at(0, 0)[0] - 13, at(0, x / 2)[1]], "x") + label([at(r / 2, 0)[0], at(0, x)[1] - 12], "r", INK.blue),
            handle: at(r, x),
          };
        },
        read: (_, py) => Y(py),
      };
    },
  },
  {
    id: "can", title: "פחית עם מעט חומר", goal: "min", what: "שטח הפנים", params: [param("הנפח חלקי π", 16, 1, 200)],
    build: ([c]) => {
      const x0 = Math.cbrt(c / 2);
      const [lo, hi] = [x0 * 0.45, x0 * 2.6];
      const { at, k, X } = fit(-hi * 1.05, hi * 1.05, -hi * 0.3, Math.min(c / lo ** 2, hi * 2.4));
      const cut = Math.min(c / lo ** 2, hi * 2.4) * 0.92;
      return {
        story: `רוצים לייצר פחית גלילית סגורה שנפחה $${n(c * Math.PI)}$. מה צריך להיות רדיוס הבסיס, כדי שכמות החומר (שטח הפנים) תהיה הקטנה ביותר?`,
        x: "רדיוס הבסיס", from: 0, to: Infinity, view: [lo, hi],
        links: [{ why: "הנפח נתון", latex: `\\pi x^{2}h=${n(c * Math.PI)}` }, { why: "מבודדים את $h$", latex: `h=\\frac{${n(c)}}{x^{2}}` }, { why: "שטח הפנים: שני בסיסים ומעטפת", latex: "P=2\\pi x^{2}+2\\pi xh" }],
        name: "P", f: e(`2*π*x^2+${q(2 * c)}*π/x`),
        sizes: (x) => [{ label: "גובה הפחית", symbol: "h", value: c / x ** 2 }],
        picture: (x) => {
          const h = Math.min(cut, c / x ** 2);
          return { svg: cylinder(at(0, h), at(0, 0), x * k) + line(at(0, 0), at(x, 0), { color: INK.red, width: 2.5 }) + label([at(x / 2, 0)[0], at(0, 0)[1] - 12], "x") + label([at(-x, 0)[0] + 14, at(0, h / 2)[1]], "h", INK.blue), handle: at(x, 0) };
        },
        read: (px) => X(px),
      };
    },
  },
  {
    id: "distance", title: "מרחק מנקודה לגרף", goal: "min", what: "המרחק", params: [param("הנקודה על ציר x", 4, 1, 12, 0.5)],
    build: ([a]) => {
      const right = a * 1.7;
      const { at, X } = fit(-a * 0.1, right, -a * 0.35, Math.max(Math.sqrt(right), a * 0.6) * 1.1);
      const d = (x: number) => Math.sqrt((x - a) ** 2 + x);
      return {
        story: `נתונה הפונקציה $y=\\sqrt{x}$ והנקודה $A(${n(a)},0)$. מצא על הגרף את הנקודה שהמרחק שלה מ-$A$ הוא הקטן ביותר.`,
        x: "שיעור ה-x של הנקודה שעל הגרף", from: 0, to: Infinity, view: [0, right],
        links: [{ why: "הנקודה על הגרף היא", latex: "\\left(x,\\sqrt{x}\\right)" }, { why: "לפי נוסחת המרחק", latex: `d=\\sqrt{\\left(x-${n(a)}\\right)^{2}+\\left(\\sqrt{x}-0\\right)^{2}}` }],
        name: "d", f: e(`sqrt((x-${q(a)})^2+x)`),
        instead: { name: "d^{2}", f: e(`(x-${q(a)})^2+x`), why: "המרחק הקטן ביותר מתקבל כאשר הריבוע שלו הקטן ביותר. כך גוזרים בלי שורש", back: Math.sqrt, backWhy: "חוזרים למרחק" },
        sizes: (x) => [{ label: "שיעור ה-y של הנקודה", symbol: "y", value: Math.sqrt(x) }],
        picture: (x) => ({
          svg: line(at(-a * 0.1, 0), at(right, 0), { color: INK.soft }) + graphOf(at, Math.sqrt, 0, right) + line(at(a, 0), at(x, Math.sqrt(x)), { color: INK.blue, width: 3 }) + label([at(a, 0)[0], at(a, 0)[1] + 16], "A", INK.line)
            + label([(at(a, 0)[0] + at(x, 0)[0]) / 2 + 12, (at(a, 0)[1] + at(x, Math.sqrt(x))[1]) / 2 - (d(x) > 0 ? 4 : 0)], "d", INK.blue),
          handle: at(x, Math.sqrt(x)),
        }),
        read: (px) => X(px),
      };
    },
  },
  {
    id: "segment", title: "קטע בין שני גרפים", goal: "max", what: "האורך", params: [param("שיפוע הישר", 2, -4, 4), param("חיתוך הישר עם ציר y", 3, 1, 12)],
    wrong: ([m, c]) => (m * m + 4 * c > 0 ? null : "הישר לא חותך את הפרבולה בשתי נקודות"),
    build: ([m, c]) => {
      const D = Math.sqrt(m * m + 4 * c);
      const [a, b] = [(m - D) / 2, (m + D) / 2];
      const pad = (b - a) * 0.12;
      const top = Math.max(a * a, b * b) * 1.15;
      const X = (x: number) => FRAME.x + ((x - a + pad) / (b - a + 2 * pad)) * FRAME.w;
      const Y = (y: number) => FRAME.y + ((top - y) / (top * 1.08)) * FRAME.h;
      const at = (x: number, y: number): P => [X(x), Y(y)];
      const g = `${m === 0 ? "" : m === 1 ? "x" : m === -1 ? "-x" : `${n(m)}x`}${m === 0 ? n(c) : `+${n(c)}`}`;
      return {
        story: `נתונים הפרבולה $y=x^2$ והישר $y=${g}$. ישר שמקביל לציר ה-$y$ חותך את שני הגרפים בתחום שביניהם. מה האורך הגדול ביותר של הקטע בין הגרפים?`,
        x: "שיעור ה-x של הקטע", from: a, to: b, view: [a, b],
        links: [{ why: "בין נקודות החיתוך הישר נמצא מעל הפרבולה, ולכן האורך הוא העליון פחות התחתון", latex: `L=\\left(${g}\\right)-x^{2}` }],
        name: "L", f: e(`${q(m)}*x+${q(c)}-x^2`),
        sizes: (x) => [{ label: "הקצה העליון", symbol: "y_{1}", value: m * x + c }, { label: "הקצה התחתון", symbol: "y_{2}", value: x * x }],
        picture: (x) => ({
          svg: line(at(a - pad, 0), at(b + pad, 0), { color: INK.soft }) + (a - pad < 0 ? line([X(0), FRAME.y], [X(0), FRAME.y + FRAME.h], { color: INK.soft }) : "") + graphOf(at, (t) => t * t, a - pad * 0.6, b + pad * 0.3) + line(at(a - pad, m * (a - pad) + c), at(b + pad, m * (b + pad) + c), { color: INK.green, width: 2.5 })
            + line(at(x, m * x + c), at(x, x * x), { color: INK.blue, width: 4 }) + label([X(x) + 14, (Y(m * x + c) + Y(x * x)) / 2], "L", INK.blue),
          handle: at(x, x * x),
        }),
        read: (px) => a - pad + ((px - FRAME.x) / FRAME.w) * (b - a + 2 * pad),
      };
    },
  },
  {
    id: "axes", title: "ישר דרך נקודה והצירים", goal: "min", what: "השטח", params: [param("שיעור x של הנקודה", 2, 1, 10), param("שיעור y של הנקודה", 3, 1, 10)],
    build: ([a, b]) => {
      const [lo, hi] = [a * 1.25, a * 4];
      const top = b * 5.2;
      const X = (x: number) => FRAME.x + 14 + (x / hi) * (FRAME.w - 24);
      const Y = (y: number) => FRAME.y + ((top - y) / top) * (FRAME.h - 24);
      const at = (x: number, y: number): P => [X(x), Y(y)];
      return {
        story: `דרך הנקודה $P(${n(a)},${n(b)})$ עובר ישר שחותך את החלק החיובי של שני הצירים, ויוצר איתם משולש. מה השטח הקטן ביותר של המשולש?`,
        x: "נקודת החיתוך של הישר עם ציר x", from: a, to: Infinity, view: [lo, hi],
        links: [{ why: "אותו שיפוע בין $(0,y)$ ל-$P$ ובין $P$ ל-$(x,0)$, או דמיון משולשים", latex: `\\frac{y}{x}=\\frac{${n(b)}}{x-${n(a)}}` }, { why: "מבודדים את $y$", latex: `y=\\frac{${n(b)}x}{x-${n(a)}}` }, { why: "שטח של משולש ישר זווית", latex: "S=\\frac{xy}{2}" }],
        name: "S", f: e(`${q(b)}*x^2/(2*(x-${q(a)}))`),
        sizes: (x) => [{ label: "החיתוך עם ציר y", symbol: "y", value: (b * x) / (x - a) }],
        picture: (x) => {
          const y = (b * x) / (x - a);
          return {
            svg: poly([at(0, 0), at(x, 0), at(0, y)], FILL, true) + line(at(0, 0), at(hi, 0), { color: INK.soft }) + line(at(0, 0), at(0, top), { color: INK.soft }) + `<circle cx="${X(a).toFixed(1)}" cy="${Y(b).toFixed(1)}" r="5" fill="${INK.line}"/>` + label([X(a) + 15, Y(b) - 10], "P", INK.line) + label([X(x / 2), Y(0) + 15], "x"),
            handle: at(x, 0),
          };
        },
        read: (px) => ((px - FRAME.x - 14) / (FRAME.w - 24)) * hi,
      };
    },
  },
];
export const situation = (id: string) => SITUATIONS.find((s) => s.id === id) ?? SITUATIONS[0];
