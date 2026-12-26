import { equalsTo } from "../analysis/exact";
import { constant, scaled } from "../analysis/poly";
import { before, isNothing, neat, put, sum, tex, type Answer } from "../fields/common";
import { letter, nested, nestedTex, type Level, type Value } from "../fields/nested";
import { bin, evaluate, num, variable, type Expr } from "../investigate/expr";
import { writes } from "../multi/double";
import { readIn } from "../stats/read";
import { Notes, NoWay, rounded } from "../steps/common";
import { JACOBIAN, kindOf, moved, numTex, SYSTEMS, times, type Space, type Sys, type Way } from "./bodies";

/** Triple integrals: choosing the coordinates, the bounds, the Jacobian and the three integrals. */

const r = String.raw;
export type Task = "integral" | "volume" | "average" | "centre" | "inertia";
export const TASKS: [Task, string][] = [["integral", "אינטגרל של פונקציה (או מסה לפי צפיפות)"], ["volume", "הנפח"], ["average", "הערך הממוצע של פונקציה"], ["centre", "מרכז המסה"], ["inertia", "מומנט ההתמד סביב ציר z"]];
const [X, Y] = ["x", "y"].map(variable);
const ONE = num(1);
export const readDensity = (latex: string): Expr => neat(readIn(latex.replace(/^\s*(?:f|\\rho|\\delta|w)\s*(?:(?:\\left)?\([^()=]*\))?\s*=/, ""), ["x", "y", "z"], "none").e);
const rangeTex = (l: Level) => `${rounded(tex(l.lo).trim())}\\le ${letter(l.v)}\\le ${rounded(tex(l.hi).trim())}`;

/** The same integral as an average over evenly spread points, from the inequalities of the body and not from the bounds. */
export function counted(f: Expr, S: Space, n = 60000): { value: number; scale: number } {
  // the additive sequence of the plastic number in three dimensions
  const [a, b, c] = [0.8191725133961645, 0.6710436067037893, 0.5497004779019703];
  const [x0, x1, y0, y1] = S.sides ?? [-S.reach, S.reach, -S.reach, S.reach];
  let [value, scale] = [0, 0];
  for (let i = 1; i <= n; i++) {
    const [x, y, z] = [x0 + ((i * a) % 1) * (x1 - x0), y0 + ((i * b) % 1) * (y1 - y0), S.low + ((i * c) % 1) * (S.high - S.low)];
    if (!S.inside(x, y, z)) continue;
    const v = evaluate(f, { x, y, z });
    if (!Number.isFinite(v)) continue;
    value += v;
    scale += Math.abs(v);
  }
  const box = ((x1 - x0) * (y1 - y0) * (S.high - S.low)) / n;
  return { value: value * box, scale: scale * box };
}
const agrees = (f: Expr, S: Space, value: number) => { const c = counted(f, S); return Math.abs(c.value - value) < 0.04 * c.scale + 1e-9; };

export function wayOf(S: Space, sys: Sys | "auto"): { sys: Sys; way: Way } {
  const chosen = sys === "auto" ? S.best : sys;
  const way = S.ways[chosen];
  if (!way) throw new NoWay(`לגוף הזה הכלי לא רושם גבולות בקואורדינטות ${SYSTEMS[chosen].title}. בוחרים: ${Object.keys(S.ways).map((s) => SYSTEMS[s as Sys].title).join(" או ")}`);
  return { sys: chosen, way };
}
/** The coordinates and the bounds, once for all the integrals of the question. */
function open(n: Notes, S: Space, sys: Sys, way: Way) {
  if (sys !== "cart") n.say(`עוברים לקואורדינטות **${SYSTEMS[sys].title}**. ${sys === S.best ? S.because : "זאת לא הבחירה הנוחה ביותר לגוף הזה, אבל היא אפשרית."}`, sys === "cyl"
    ? r`x=r\cos\theta,\quad y=r\sin\theta,\quad z=z,\qquad ${SYSTEMS.cyl.volume}`
    : r`x=\rho\sin\varphi\cos\theta,\quad y=\rho\sin\varphi\sin\theta,\quad z=\rho\cos\varphi,\qquad ${SYSTEMS.sph.volume}`);
  else n.tell(`נשארים בקואורדינטות **קרטזיות**. ${S.because}`);
  // the inner bounds first: that is how they are found
  [...way.levels].reverse().forEach((l, i) => n.say(way.why[i] || (l.v === "x" ? "הגבולות של $x$" : `הגבולות של $${letter(l.v)}$`), rangeTex(l)));
}
function one(n: Notes, f: Expr, S: Space, sys: Sys, way: Way, name: string, plain: string): Value {
  const g = moved(f, sys);
  const unit = f.t === "num" && f.v === 1;
  if (!unit && sys !== "cart") n.say("הפונקציה בקואורדינטות החדשות", `${tex(f)}=${tex(g)}`);
  const h = neat(times(g, JACOBIAN[sys]));
  if (isNothing(h)) return { value: 0, form: num(0), verified: true };
  n.say(sys === "cart" ? "רושמים את האינטגרל" : `רושמים את האינטגרל. לא שוכחים את היעקוביאן $${SYSTEMS[sys].jacobian}$`, `${name}=${plain}=${nestedTex(h, way.levels)}`);
  const v = nested(h, way.levels, n, name, 3e-3);
  return { ...v, verified: v.verified && agrees(f, S, v.value) };
}
const plainOf = (f: Expr) => (f.t === "num" && f.v === 1 ? r`\iiint_V dV` : r`\iiint_V ${before(f)}dV`);

export function solveTriple(task: Task, id: string, values: readonly string[], density: string, wanted: Sys | "auto"): Answer & { sys: Sys; space: Space; levels: Level[] } {
  const S = kindOf(id).build(values);
  const { sys, way } = wayOf(S, wanted);
  const f = task === "volume" ? ONE : readDensity(density);
  const n = new Notes();
  const spots = [0.31, -0.42, 0.17].map((x, i) => ({ x: x * S.reach, y: 0.23 * (i + 1) * S.reach, z: S.low + (0.3 + 0.2 * i) * (S.high - S.low) })).filter((p) => S.inside(p.x, p.y, p.z));
  if (spots.some((p) => !Number.isFinite(evaluate(f, p)))) throw new NoWay("הפונקציה לא מוגדרת בחלק מהגוף");
  open(n, S, sys, way);
  const constantOne = f.t === "num" && f.v === 1;
  const done = (question: string, verified: boolean, note?: string, form?: Expr | null) => ({ question, steps: n.steps, verified, note, form, sys, space: S, levels: way.levels });
  if (task === "volume" || task === "integral") {
    const v = one(n, f, S, sys, way, task === "volume" ? "V" : "I", plainOf(f));
    n.say("התשובה", `${plainOf(f)}${writes(v.value, v.form)}`);
    return done(task === "volume" ? `חשבו את הנפח של ${S.text}.` : `חשבו את $${plainOf(f)}$, כאשר $V$ הוא ${S.text}.`, v.verified, v.note, v.form);
  }
  if (task === "average") {
    n.tell("**הנפח:**");
    const V = one(n, ONE, S, sys, way, "V", plainOf(ONE));
    n.tell("**האינטגרל של הפונקציה:**");
    const I = one(n, f, S, sys, way, "I", plainOf(f));
    n.say("הערך הממוצע הוא האינטגרל חלקי הנפח", r`\bar f=\frac{1}{V}\iiint_V f\,dV${ratio(I, V)}`);
    return done(`מצאו את הערך הממוצע של $f(x,y,z)=${tex(f)}$ ב${S.text.replace(/^ה/, "")}.`, V.verified && I.verified, V.note ?? I.note);
  }
  const what = constantOne ? "אחיד" : `עם הצפיפות $\\delta(x,y,z)=${tex(f)}$`;
  if (task === "inertia") {
    const g = neat(times(sum([bin("^", X, num(2)), bin("^", Y, num(2))]), f));
    n.say("מומנט ההתמד: כל נקודה תורמת את ריבוע המרחק שלה מציר $z$, כפול הצפיפות", r`I_z=\iiint_V (x^2+y^2)\,\delta\,dV`);
    const v = one(n, g, S, sys, way, "I_z", r`\iiint_V ${before(g)}dV`);
    n.say("התשובה", `I_z${writes(v.value, v.form)}`);
    return done(`הגוף הוא ${S.text}, ${what}. חשבו את מומנט ההתמד שלו סביב ציר $z$.`, v.verified, v.note, v.form);
  }
  n.tell("**המסה:**");
  const M = one(n, f, S, sys, way, "M", plainOf(f));
  if (!(Math.abs(M.value) > 1e-12)) throw new NoWay("המסה יצאה 0, ולכן אין מרכז מסה. בודקים את הצפיפות");
  let [verified, note] = [M.verified, M.note];
  const found: string[] = [];
  // the body and the density stay the same under x → −x
  const mirrored = (v: "x" | "y") => S.round && spots.length > 0 && [[0.3, 0.2, 0.4], [0.5, -0.4, 0.6], [-0.2, 0.6, 0.3]].every(([x, y, z]) => {
    const p = { x: x * S.reach, y: y * S.reach, z: S.low + z * (S.high - S.low) };
    return Math.abs(evaluate(f, p) - evaluate(f, { ...p, [v]: -p[v] })) < 1e-9 * (1 + Math.abs(evaluate(f, p)));
  });
  for (const v of ["x", "y", "z"] as const) {
    if (v !== "z" && mirrored(v)) {
      n.say(`הגוף והצפיפות סימטריים ביחס למישור $${v}=0$, ולכן אין צורך לחשב`, `\\bar ${v}=0`);
      found.push("0");
      continue;
    }
    const g = neat(times(variable(v), f));
    n.tell(`**הקואורדינטה $\\bar ${v}$:**`);
    const I = one(n, g, S, sys, way, `M_${v}`, r`\iiint_V ${before(g)}dV`);
    if (Math.abs(I.value) < 1e-12) n.tell("האינטגרל הוא $0$.");
    n.say("מחלקים במסה", r`\bar ${v}=\frac{1}{M}\iiint_V ${v}\,\delta\,dV${ratio(I, M)}`);
    found.push(rounded(tex(constant(I.value / M.value)).trim()));
    verified = verified && I.verified;
    note ??= I.note;
  }
  n.say("מרכז המסה", r`\left(\bar x,\ \bar y,\ \bar z\right)=\left(${found.map((x) => x.replace(/^(-?\d+\.\d{4,})$/, (s) => numTex(Number(Number(s).toFixed(4))))).join(",\\ ")}\right)`);
  return done(`הגוף הוא ${S.text}, ${what}. מצאו את מרכז המסה שלו.`, verified, note);
}
const ratio = (a: Value, b: Value) => (a.form && b.form ? writes(a.value / b.value, bin("/", a.form, b.form)) : equalsTo(a.value / b.value));
export { put, scaled };
