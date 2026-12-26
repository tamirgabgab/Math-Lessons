import { constant, hasVariable, scaled } from "../analysis/poly";
import { exactly, flat } from "../multi/common";
import { bin, call, evaluate, neg, variable, type Expr } from "../investigate/expr";
import { squared } from "../fields/common";
import { level, nested } from "../fields/nested";
import { writes } from "../multi/double";
import type { Skeleton } from "../probability/shapes";
import { readIn } from "../stats/read";
import { isZero, Notes, NoWay } from "../steps/common";
import { checkRange, close, curvePicture, d, f, inBrackets, lengthSteps, lineTex, neat, numTex, pointTex, r, square, TH, tex, times, valueAt, zeros, type Answer, type Range } from "./common";

export type PolarTask = "area" | "between" | "length" | "tangent" | "table" | "cartesian";
export const POLAR_TASKS: [PolarTask, string][] = [["area", "שטח"], ["between", "שטח בין שתי עקומות"], ["length", "אורך העקומה"], ["tangent", "משיק בנקודה"], ["table", "סימטריה וציור"], ["cartesian", "מעבר ל-x ו-y"]];

/** r = 1 + cos θ. The left side may be left out, and t is read as θ. */
export function readPolar(latex: string): Expr {
  const sides = latex.replace(/(?<![a-zA-Z\\])t(?![a-zA-Z])/g, "\\theta ").split("=");
  if (sides.length > 2) throw new NoWay("כותבים את העקומה כ-r לפי θ, למשל r=1+cos θ");
  if (sides.length === 2 && !/^\s*r\s*(\(\s*(\\theta|θ)\s*\)|\\left\(\s*(\\theta|θ)\s*\\right\))?\s*$/.test(sides[0])) throw new NoWay("כותבים את העקומה כ-r לפי θ, למשל r=1+cos θ");
  return neat(readIn(sides[sides.length - 1], ["θ"], "none").e);
}
const TAU = 2 * Math.PI;
const cos = call("cos", TH);
const sin = call("sin", TH);
/** x(θ), y(θ) */
export const planeOfPolar = (R: Expr): [(t: number) => number, (t: number) => number] => {
  const g = f(R, "θ");
  return [(t) => g(t) * Math.cos(t), (t) => g(t) * Math.sin(t)];
};
const rangeTex = ({ from, to }: Range) => `${numTex(from)}\\le\\theta\\le ${numTex(to)}`;
const picture = (R: Expr, { from, to }: Range, points: Parameters<typeof curvePicture>[1] = [], tangents: Parameters<typeof curvePicture>[2] = []): Skeleton[] | undefined => {
  const [x, y] = planeOfPolar(R);
  return curvePicture([{ x, y, from, to }], points, tangents);
};
/** The range in which the curve is drawn once: a rose with an odd number of petals closes after half a turn. */
export function onceAround(R: Expr): number {
  const [x, y] = planeOfPolar(R);
  for (const T of [Math.PI, TAU, 4 * Math.PI]) if ([0.13, 0.7, 1.9, 2.6].every((t) => close(x(t), x(t + T), 1e-8) && close(y(t), y(t + T), 1e-8))) return T;
  return TAU;
}

function halfSquares(n: Notes, inside: Expr, range: Range, name = "S") {
  const all = nested(neat(scaled(0.5, neat(inside))), [level("θ", range.from, range.to)], n, name);
  return all;
}
const sectorArea = (g: (t: number) => number, { from, to }: Range) => {
  const N = 20000;
  let s = 0;
  for (let i = 0; i < N; i++) { const t = from + ((to - from) * (i + 0.5)) / N; s += (g(t) ** 2 / 2) * ((to - from) / N); }
  return s;
};

export function polarArea(R: Expr, range: Range): Answer {
  checkRange(range, [R], "θ");
  if (range.to - range.from > TAU + 1e-9) throw new NoWay("בטווח של יותר מסיבוב אחד השטח נספר פעמיים. צריך טווח שבו העקומה מצוירת פעם אחת");
  const g = f(R, "θ");
  const once = onceAround(R);
  const n = new Notes();
  if (once < range.to - range.from - 1e-9 && Math.abs(range.to - range.from - TAU) < 1e-9) n.tell(`העקומה מצוירת כולה כבר ב-$0\\le\\theta\\le ${numTex(once)}$, ולכן בטווח של סיבוב שלם השטח נספר פעמיים. מחשבים רק על $${rangeTex({ from: range.from, to: range.from + once })}$.`);
  const use = once < range.to - range.from - 1e-9 ? { from: range.from, to: range.from + once } : range;
  n.say("שטח של גזרה בקואורדינטות קוטביות", r`S=\frac12\int_{\alpha}^{\beta}r^2(\theta)\,d\theta`);
  const [raw, sq] = [squared(R), tex(flat(square(R)))];
  const ends = (body: string) => r`\frac12\int_{${numTex(use.from)}}^{${numTex(use.to)}}${body}d\theta`;
  const first = `S=${ends(`${raw}\\,`)}`;
  n.say("מציבים", raw.includes("left") && !sq.includes("left") ? `${first}=${ends(r`\left(${sq}\right)`)}` : first);
  const zs = zeros(g, use.from, use.to).filter((t) => t < use.to - 1e-6 || use.to - use.from < TAU - 1e-6);
  const all = halfSquares(n, square(R), use);
  if (zs.length) n.say("הערכים שבהם העקומה עוברת בראשית", `r=0\\ \\Longrightarrow\\ \\theta=${zs.map(numTex).join(",\\ ")}`);
  let form = all.form;
  if (loops(R, use) && zs.length === 2) {
    n.tell("בין שני הערכים האלה, או מחוץ להם, $r$ שלילי והעקומה מציירת **לולאה פנימית**. האינטגרל על סיבוב שלם סופר את שטח הלולאה פעמיים.");
    const small = g((zs[0] + zs[1]) / 2) < 0 ? { from: zs[0], to: zs[1] } : { from: zs[1] - TAU, to: zs[0] };
    const inner = halfSquares(n, square(R), small, "S_1");
    if (inner.form && all.form) {
      const [whole, ring] = [1, 2].map((k) => { const e = bin("-", all.form!, scaled(k, inner.form!)); return exactly(e) ?? neat(e); });
      n.say("כל השטח שבתוך העקומה, אחרי שמורידים את הספירה הכפולה", `S-S_1${writes(evaluate(whole, {}), whole)}`);
      n.say("השטח שבין הלולאה הגדולה לקטנה", `S-2S_1${writes(evaluate(ring, {}), ring)}`);
      form = whole;
    }
  }
  return {
    question: `חשבו את השטח שכולאת העקומה $r=${tex(R)}$ בטווח $${rangeTex(range)}$.`, steps: n.steps,
    verified: all.verified && close(sectorArea(g, use), all.value, 1e-5), note: all.note, form, picture: picture(R, use),
  };
}
/** r is positive in one part and negative in another, on the same side of the plane. */
const loops = (R: Expr, { from, to }: Range) => {
  const g = f(R, "θ");
  if (to - from < TAU - 1e-6) return false;
  // where the curve passes twice in the same direction, with two different distances
  return Array.from({ length: 60 }, (_, i) => from + (Math.PI * (i + 0.5)) / 60).some((t) => { const [a, b] = [g(t), g(t + Math.PI)]; return a * b < -1e-6 && Math.abs(a + b) > 1e-6; });
};

/** Inside the first curve and outside the second one. */
export function between(R: Expr, Q: Expr, both: boolean): Answer {
  const [g, h] = [f(R, "θ"), f(Q, "θ")];
  checkRange({ from: 0, to: TAU }, [R, Q], "θ");
  const n = new Notes();
  const meet = zeros((t) => g(t) - h(t), 0, TAU).filter((t) => t < TAU - 1e-6);
  if (!meet.length) throw new NoWay("שתי העקומות לא נחתכות באותה זווית");
  n.say("נקודות החיתוך: משווים את שני הביטויים", `${tex(R)}=${tex(Q)}\\ \\Longrightarrow\\ \\theta=${meet.map(numTex).join(",\\ ")}`);
  const cuts = [...meet, meet[0] + TAU];
  const parts = cuts.slice(1).map((to, i) => ({ from: cuts[i], to })).map((p) => (p.from >= Math.PI && p.to > TAU ? { from: p.from - TAU, to: p.to - TAU } : p));
  const where = (p: Range) => (p.from + p.to) / 2;
  const samples = (p: Range) => Array.from({ length: 50 }, (_, i) => p.from + ((p.to - p.from) * (i + 0.5)) / 50);
  const pieces: { range: Range; e: Expr; raw: string }[] = [];
  /** The part of a curve where r isn't negative. */
  const positive = (E: Expr, p: Range): Range[] => {
    const G = f(E, "θ");
    const z = [p.from, ...zeros(G, p.from, p.to).filter((t) => t > p.from + 1e-6 && t < p.to - 1e-6), p.to];
    return z.slice(1).map((to, i) => ({ from: z[i], to })).filter((q) => G(where(q)) > 0);
  };
  for (const p of parts) {
    const outer = g(where(p)) > h(where(p));
    if (both) {
      const E = outer ? Q : R;
      for (const q of positive(E, p)) pieces.push({ range: q, e: square(E), raw: squared(E) });
    } else if (outer) {
      if (samples(p).every((t) => h(t) >= -1e-9)) pieces.push({ range: p, e: bin("-", square(R), square(Q)), raw: `\\left[${squared(R)}-${squared(Q)}\\right]` });
      else {
        for (const q of positive(R, p)) pieces.push({ range: q, e: square(R), raw: squared(R) });
        const minus = positive(Q, p);
        if (minus.length) throw new NoWay("באחד הקטעים r של העקומה השנייה מחליף סימן, והתחום מסובך מדי לכלי. אפשר לחשב כל שטח בנפרד במשימה \"שטח\"");
      }
    }
  }
  if (!pieces.length) throw new NoWay("אין תחום כזה: העקומה הראשונה לא יוצאת מהשנייה");
  for (const p of pieces) if (p.range.from > TAU - 1e-9) p.range = { from: p.range.from - TAU, to: p.range.to - TAU };
  pieces.sort((p, q) => p.range.from - q.range.from);
  const between_ = pieces.map((p) => `$${rangeTex(p.range)}$`).join(" וגם ");
  n.tell(both ? `השטח המשותף: בכל זווית לוקחים את העקומה הקרובה יותר לראשית. הקטעים: ${between_}.` : `העקומה הראשונה רחוקה יותר מהראשית בתחום ${between_}.`);
  n.say(both ? "מחברים שטחים של גזרות" : "מחסרים את שטחי הגזרות", `S=${pieces.map((p) => r`\frac12\int_{${numTex(p.range.from)}}^{${numTex(p.range.to)}}${p.raw}\,d\theta`).join("+")}`);
  const results = pieces.map((p, i) => halfSquares(n, p.e, p.range, pieces.length > 1 ? `S_${i + 1}` : "S"));
  const value = results.reduce((s, x) => s + x.value, 0);
  const sum = results.every((x) => x.form) ? results.map((x) => exactly(x.form!) ?? x.form!).reduce((a, b) => bin("+", a, b)) : null;
  const form = sum && (exactly(sum) ?? neat(sum));
  if (pieces.length > 1) n.say("מחברים את החלקים", `S${writes(value, form)}`);
  // counting small squares
  const M = 900;
  const far = Math.max(...samples({ from: 0, to: TAU }).flatMap((t) => [Math.abs(g(t)), Math.abs(h(t))])) * 1.02;
  const inside = (G: (t: number) => number, x: number, y: number) => { const t = (Math.atan2(y, x) + TAU) % TAU; return Math.hypot(x, y) < G(t); };
  let count = 0;
  for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) {
    const [x, y] = [((2 * i + 1) / M - 1) * far, ((2 * j + 1) / M - 1) * far];
    const [a, b] = [inside(g, x, y), inside(h, x, y)];
    if (a && (both ? b : !b)) count++;
  }
  const rough = count * ((2 * far) / M) ** 2;
  const [x1, y1] = planeOfPolar(R);
  const [x2, y2] = planeOfPolar(Q);
  return {
    question: both ? `חשבו את השטח המשותף לתחומים שבתוך $r=${tex(R)}$ ובתוך $r=${tex(Q)}$.` : `חשבו את השטח שבתוך העקומה $r=${tex(R)}$ ומחוץ לעקומה $r=${tex(Q)}$.`,
    steps: n.steps, note: results.find((x) => x.note)?.note, form, verified: results.every((x) => x.verified) && Math.abs(rough - value) < 6e-3 * (1 + value),
    picture: curvePicture([{ x: x1, y: y1, from: 0, to: TAU }, { x: x2, y: y2, from: 0, to: TAU, color: "#e8590c" }], meet.slice(0, 6).map((t) => ({ x: x1(t), y: y1(t), name: "" }))),
  };
}

export function polarLength(R: Expr, range: Range): Answer {
  checkRange(range, [R], "θ");
  const n = new Notes();
  const once = onceAround(R);
  let use = range;
  if (once < range.to - range.from - 1e-9) {
    use = { from: range.from, to: range.from + once };
    n.tell(`העקומה מצוירת כולה כבר בטווח $${rangeTex(use)}$, ולכן מחשבים רק עליו.`);
  }
  const D = d(R, "θ");
  n.say("הנגזרת", `r'(\\theta)=${tex(D)}`);
  const form = lengthSteps(n, [R, D], "θ", use, r`L=\int_{\alpha}^{\beta}\sqrt{r^2+r'^2}\,d\theta`, "נוסחת האורך בקואורדינטות קוטביות");
  const [X, Y] = planeOfPolar(R);
  const N = 20000;
  let s = 0;
  for (let i = 0; i < N; i++) { const [u, w] = [i, i + 1].map((k) => use.from + ((use.to - use.from) * k) / N); s += Math.hypot(X(w) - X(u), Y(w) - Y(u)); }
  return {
    question: `חשבו את אורך העקומה $r=${tex(R)}$ בטווח $${rangeTex(range)}$.`, steps: n.steps, form: form ?? null,
    verified: form === null || (form !== undefined && close(evaluate(form, {}), s, 1e-5)),
    note: form === null ? "אין לכלי קדומה לאינטגרל הזה, ולכן האורך חושב מספרית." : undefined, picture: picture(R, use),
  };
}

export function polarTangent(R: Expr, t0: number): Answer {
  const n = new Notes();
  const D = d(R, "θ");
  const at = numTex(t0);
  const [r0, d0, c0, s0] = [R, D, cos, sin].map((e) => valueAt(e, "θ", t0));
  if (![r0, d0].every((v) => Number.isFinite(v.value))) throw new NoWay("העקומה לא מוגדרת בזווית הזאת");
  const [x0, y0] = [valueAt(neat(times(r0.expr, c0.expr)), "θ", 0), valueAt(neat(times(r0.expr, s0.expr)), "θ", 0)];
  n.say(`הנקודה שמתאימה ל-$\\theta=${at}$`, `r${r0.equal}\\ \\Longrightarrow\\ \\left(x,\\,y\\right)=\\left(r\\cos\\theta,\\,r\\sin\\theta\\right)=${pointTex(x0, y0)}`);
  n.aside("העקומה היא $x=r(\\theta)\\cos\\theta,\\ y=r(\\theta)\\sin\\theta$, ולכן", r`\frac{dy}{dx}=\frac{r'\sin\theta+r\cos\theta}{r'\cos\theta-r\sin\theta}`);
  n.say("גוזרים ומציבים", `r'(\\theta)=${tex(D)},\\qquad r'\\left(${at}\\right)${d0.equal}`);
  const top = valueAt(neat(bin("+", times(d0.expr, s0.expr), times(r0.expr, c0.expr))), "θ", 0);
  const low = valueAt(neat(bin("-", times(d0.expr, c0.expr), times(r0.expr, s0.expr))), "θ", 0);
  if (Math.abs(top.value) < 1e-9 && Math.abs(low.value) < 1e-9) throw new NoWay("בנקודה הזאת גם r וגם הנגזרת מתאפסים, ואין שיפוע מהנוסחה. בראשית המשיק הוא הישר θ = הזווית שבה r=0");
  const m = Math.abs(low.value) < 1e-9 ? null : valueAt(bin("/", top.expr, low.expr), "θ", 0);
  const b = (v: { tex: string }) => inBrackets(v.tex);
  n.say(m ? "השיפוע" : "המכנה מתאפס, והמשיק אנכי", m ? r`\frac{dy}{dx}=\frac{${b(d0)}\cdot ${b(s0)}+${b(r0)}\cdot ${b(c0)}}{${b(d0)}\cdot ${b(c0)}-${b(r0)}\cdot ${b(s0)}}=\frac{${top.tex}}{${low.tex}}${m.equal}` : r`${b(d0)}\cdot ${b(c0)}-${b(r0)}\cdot ${b(s0)}=0`);
  if (Math.abs(r0.value) < 1e-9) n.tell("העקומה עוברת כאן בראשית, ולכן המשיק הוא הישר בכיוון הזווית עצמה.");
  n.say("משוואת המשיק", lineTex(x0, y0, m));
  const [X, Y] = planeOfPolar(R);
  const h = 1e-4;
  const [u, w] = [X(t0 + h) - X(t0 - h), Y(t0 + h) - Y(t0 - h)];
  const dir = m ? [1, m.value] : [0, 1];
  return {
    question: `מצאו את משוואת המשיק לעקומה $r=${tex(R)}$ בנקודה שבה $\\theta=${at}$.`, steps: n.steps,
    verified: Math.abs(u * dir[1] - w * dir[0]) < 1e-3 * Math.hypot(u, w) * Math.hypot(dir[0], dir[1]),
    picture: picture(R, { from: Math.min(0, t0), to: Math.max(onceAround(R), t0) }, [{ x: x0.value, y: y0.value, name: "P" }], [{ x: x0.value, y: y0.value, dx: dir[0], dy: dir[1] }]),
  };
}

export function polarTable(R: Expr): Answer {
  const n = new Notes();
  const g = f(R, "θ");
  const T = onceAround(R);
  checkRange({ from: 0, to: T }, [R], "θ");
  const samples = Array.from({ length: 23 }, (_, i) => 0.077 + (T * i) / 23);
  const same = (h: (t: number) => number, sign = 1) => samples.every((t) => close(h(t), sign * g(t), 1e-8));
  const symmetric = (match: (x: number, y: number) => [number, number]) => {
    const [X, Y] = planeOfPolar(R);
    const pts = Array.from({ length: 1440 }, (_, i) => [X((T * i) / 1440), Y((T * i) / 1440)]);
    const size = Math.max(...pts.map(([x, y]) => Math.hypot(x, y)));
    return samples.every((t) => { const [x, y] = match(X(t), Y(t)); return pts.some(([p, q]) => Math.hypot(p - x, q - y) < 0.012 * size); });
  };
  const closed = close(g(0), (T === Math.PI ? -1 : 1) * g(T), 1e-7);
  n.say(closed ? "העקומה מצוירת כולה פעם אחת בטווח" : "העקומה לא נסגרת. מציירים אותה בטווח", `0\\le\\theta\\le ${numTex(T)}`);
  const rows = [
    ["לציר $x$: מחליפים את $\\theta$ ב-$-\\theta$", same((t) => g(-t)) || (closed && symmetric((x, y) => [x, -y])), r`r(-\theta)=r(\theta)`, same((t) => g(-t))],
    ["לציר $y$: מחליפים את $\\theta$ ב-$\\pi-\\theta$", same((t) => g(Math.PI - t)) || (closed && symmetric((x, y) => [-x, y])), r`r(\pi-\theta)=r(\theta)`, same((t) => g(Math.PI - t))],
    ["לראשית: מחליפים את $\\theta$ ב-$\\theta+\\pi$", same((t) => g(t + Math.PI)) || (closed && symmetric((x, y) => [-x, -y])), r`r(\theta+\pi)=r(\theta)`, same((t) => g(t + Math.PI))],
  ] as const;
  for (const [why, yes, eq, direct] of rows) n.tell(`סימטריה ${why}. ${yes ? (direct ? `מתקיים $${eq}$, ולכן **יש** סימטריה.` : "**יש** סימטריה, לפי הצורה של העקומה.") : "**אין** סימטריה."}`);
  const zs = zeros(g, 0, T).filter((t) => t < T - 1e-6);
  n.say("העקומה עוברת בראשית כש-$r=0$", zs.length ? `\\theta=${zs.map(numTex).join(",\\ ")}` : r`\text{אף פעם}`);
  const D = d(R, "θ");
  if (!isZero(D)) {
    const ex = zeros(f(D, "θ"), 0, T).filter((t) => t < T - 1e-6);
    if (ex.length && ex.length < 13) n.say("המרחק מהראשית הכי גדול או הכי קטן כש-$r'(\\theta)=0$", `r'=${tex(D)}=0\\ \\Longrightarrow\\ ${ex.map((t) => `r\\left(${numTex(t)}\\right)${valueAt(R, "θ", t).equal}`).join(",\\quad ")}`);
  }
  const angles = [0, 1 / 6, 1 / 4, 1 / 3, 1 / 2, 2 / 3, 3 / 4, 5 / 6, 1].map((k) => k * Math.PI);
  n.say("טבלת ערכים", r`\begin{array}{c|${"c".repeat(angles.length)}}\theta&${angles.map(numTex).join("&")}\\\hline r&${angles.map((t) => { const v = valueAt(R, "θ", t); return Number.isFinite(v.value) ? (v.equal.startsWith("=") ? v.tex : String(Number(v.value.toFixed(2)))) : "-"; }).join("&")}\end{array}`);
  return { question: `חקרו את העקומה $r=${tex(R)}$: תחום, סימטריה, מעבר בראשית וטבלת ערכים, וציירו אותה.`, steps: n.steps, verified: true, picture: picture(R, { from: 0, to: T }) };
}

/** An equation in x and y. */
export function polarCartesian(R: Expr): Answer {
  const n = new Notes();
  const [x, y] = [variable("x"), variable("y")];
  const g = f(R, "θ");
  const samples = Array.from({ length: 40 }, (_, i) => 0.05 + (TAU * i) / 40).filter((t) => Number.isFinite(g(t)) && Math.abs(g(t)) < 1e3);
  const holds = (e: Expr) => samples.every((t) => Math.abs(evaluate(e, { x: g(t) * Math.cos(t), y: g(t) * Math.sin(t) })) < 1e-6 * (1 + g(t) ** 4));
  const done = (kind?: string): Answer => { if (kind) n.tell(kind); return { question: `כתבו את העקומה $r=${tex(R)}$ בקואורדינטות $x,y$.`, steps: n.steps, verified: true, picture: picture(R, { from: 0.0005, to: onceAround(R) - 0.0005 }) }; };
  n.aside("הקשרים", r`x=r\cos\theta,\quad y=r\sin\theta,\quad x^2+y^2=r^2`);
  if (!hasVariable(R)) {
    const c = evaluate(R, {});
    n.say("מעלים בריבוע", `r^2=${numTex(c * c)}\\ \\Longrightarrow\\ x^2+y^2=${numTex(c * c)}`);
    return done("זה מעגל סביב הראשית.");
  }
  // r = a cos θ + b sin θ + c, by three values
  const [p, q, s, u] = [g(0), g(Math.PI / 2), g(Math.PI), g(1.234)];
  const [a, c] = [(p - s) / 2, (p + s) / 2];
  const b = q - c;
  if ([a, b, c].every(Number.isFinite) && close(u, a * Math.cos(1.234) + b * Math.sin(1.234) + c, 1e-9) && close(g(4), a * Math.cos(4) + b * Math.sin(4) + c, 1e-9)) {
    const line = neat(bin("+", scaled(a, x), scaled(b, y)));
    if (Math.abs(c) < 1e-9) {
      n.say("כופלים ב-$r$", `r^2=${tex(neat(times(variable("r"), R)))}`);
      n.say("מציבים את הקשרים", `x^2+y^2=${tex(line)}`);
      const sq = (v: string, k: number) => (Math.abs(k) < 1e-12 ? `${v}^2` : `\\left(${v}${k > 0 ? "-" : "+"}${numTex(Math.abs(k) / 2)}\\right)^2`);
      n.say("משלימים לריבוע", `${sq("x", a)}+${sq("y", b)}=${numTex((a * a + b * b) / 4)}`);
      const e = neat(bin("-", bin("+", square(x), square(y)), line));
      if (!holds(e)) throw new NoWay("הבדיקה המספרית לא אישרה את המעבר");
      return done(`זה מעגל שעובר בראשית. המרכז שלו $\\left(${numTex(a / 2)},\\ ${numTex(b / 2)}\\right)$ והרדיוס $${numTex(Math.hypot(a, b) / 2)}$.`);
    }
    n.say("כופלים ב-$r$", `r^2=${numTex(c) === "1" ? "" : numTex(c) === "-1" ? "-" : numTex(c)}r${line.t === "num" ? "" : `${tex(line).startsWith("-") ? "" : "+"}${tex(neat(times(variable("r"), bin("-", R, constant(c)))))}`}`);
    const e = neat(bin("-", bin("-", bin("^", bin("-", bin("+", square(x), square(y)), line), constant(2)), times(constant(c * c), bin("+", square(x), square(y)))), constant(0)));
    if (!holds(e)) throw new NoWay("הבדיקה המספרית לא אישרה את המעבר");
    n.say("מעבירים אגף ומעלים בריבוע, כדי להיפטר מ-$r$", `\\left(x^2+y^2${tex(neat(neg(line))).startsWith("-") ? "" : "+"}${tex(neat(neg(line)))}\\right)^2=${c * c === 1 ? "" : numTex(c * c)}\\left(x^2+y^2\\right)`);
    return done("זו לימסון. כשהמספר החופשי שווה למקדם מקבלים קרדיואידה.");
  }
  // r = 1/(a cos θ + b sin θ + c): a line, or a conic with its focus at the origin
  const h = (t: number) => 1 / g(t);
  // three angles at which nothing is likely to be zero
  const [k1, k2] = [0.9, 1.7];
  const [m1, m2, m3, m4] = [h(k1), h(-k1), h(k2), h(-k2)];
  const b1 = (m1 - m2) / (2 * Math.sin(k1));
  const a1 = ((m1 + m2) / 2 - (m3 + m4) / 2) / (Math.cos(k1) - Math.cos(k2));
  const c1 = (m1 + m2) / 2 - a1 * Math.cos(k1);
  if ([a1, b1, c1].every(Number.isFinite) && [1.234, 4, 5.3].every((t) => close(h(t), a1 * Math.cos(t) + b1 * Math.sin(t) + c1, 1e-9))) {
    const lin = neat(bin("+", scaled(a1, x), scaled(b1, y)));
    if (Math.abs(c1) < 1e-9) {
      n.say("כופלים במכנה ומציבים", `${tex(neat(lin))}=1`);
      return done("זה ישר.");
    }
    const e1 = Math.hypot(a1, b1) / Math.abs(c1);
    n.say("כופלים במכנה", `${tex(neat(scaled(c1, variable("r"))))}${tex(lin).startsWith("-") ? "" : "+"}${tex(lin)}=1`);
    n.say("מבודדים את $r$ ומעלים בריבוע", `${c1 * c1 === 1 ? "" : numTex(c1 * c1)}\\left(x^2+y^2\\right)=\\left(1${tex(neat(neg(lin))).startsWith("-") ? "" : "+"}${tex(neat(neg(lin)))}\\right)^2`);
    return done(`זה חתך חרוט שמוקד שלו בראשית, עם אקסצנטריות $e=${numTex(e1)}$: ${Math.abs(e1 - 1) < 1e-9 ? "פרבולה" : e1 < 1 ? "אליפסה" : "היפרבולה"}.`);
  }
  throw new NoWay("הכלי עובר ל-x ו-y בעקומות מהצורה r = a·cos θ + b·sin θ + c או r = 1/(a·cos θ + b·sin θ + c)");
}
