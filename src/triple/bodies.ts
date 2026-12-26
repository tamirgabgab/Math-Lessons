import { constant, hasVariable, scaled } from "../analysis/poly";
import { need } from "../draw/nice";
import { neat, put, sum, tex } from "../fields/common";
import { level, type Level } from "../fields/nested";
import { readPlane } from "../fields/space";
import { bin, call, evaluate, num, variable, type Env, type Expr } from "../investigate/expr";
import { polarize } from "../multi/double";
import { readIn } from "../stats/read";
import { NoWay, rounded } from "../steps/common";

/** The bodies of triple integrals. Each one gives its bounds in the coordinates that suit it, and says who is inside. */

const r = String.raw;
export type Sys = "cart" | "cyl" | "sph";
export const SYSTEMS: Record<Sys, { title: string; order: readonly [string, string, string]; volume: string; jacobian: string }> = {
  cart: { title: "קרטזיות", order: ["x", "y", "z"], volume: r`dV=dz\,dy\,dx`, jacobian: "1" },
  cyl: { title: "גליליות", order: ["θ", "r", "z"], volume: r`dV=r\,dz\,dr\,d\theta`, jacobian: "r" },
  sph: { title: "כדוריות", order: ["θ", "φ", "ρ"], volume: r`dV=\rho^2\sin\varphi\,d\rho\,d\varphi\,d\theta`, jacobian: r`\rho^2\sin\varphi` },
};
export type BodyId = "box" | "tetra" | "cylinder" | "cone" | "bowl" | "dome" | "between" | "ball" | "half" | "shell" | "icecream" | "hole" | "own";
export interface Way { levels: Level[]; /** Where each bound comes from, the inner variable first. */ why: string[] }
export interface Space {
  text: string;
  ways: Partial<Record<Sys, Way>>;
  best: Sys;
  because: string;
  /** For the count that checks the bounds. */
  inside: (x: number, y: number, z: number) => boolean;
  /** Everything is inside |x|,|y| ≤ reach and low ≤ z ≤ high. */
  reach: number;
  low: number;
  high: number;
  /** The box around a body that isn't around the z axis: x from, to, y from, to. */
  sides?: readonly [number, number, number, number];
  /** Turning around the z axis, or a reflection, leaves the body in place. */
  round: boolean;
}
export interface Part { label: string; initial: string; /** Not a number: a formula. */ formula?: boolean }
export interface Kind { id: BodyId; title: string; parts: Part[]; build: (v: readonly string[]) => Space }

const [X, Y, Z, R_, TH, PH, RHO] = ["x", "y", "z", "r", "θ", "φ", "ρ"].map(variable);
export const times = (...list: Expr[]) => list.reduce((a, b) => bin("*", a, b));
const square = (e: Expr) => bin("^", e, num(2));
const root = (e: Expr) => call("sqrt", e);
const TAU = 2 * Math.PI;
export const numTex = (v: number) => rounded(tex(constant(v)).trim());
const size = (raw: string, name: string) => { const v = need(raw, name); if (!(v > 0) || !Number.isFinite(v)) throw new NoWay(`${name} צריך להיות חיובי`); return v; };
const FULL = "הגוף סימטרי סביב ציר $z$, ולכן הזווית $\\theta$ עושה סיבוב שלם.";
const read = (raw: string, vars: string[], name: string): Expr => {
  try { return neat(readIn(raw.replace(/^\s*[xyz]\s*=/, ""), vars, "none").e); } catch (e) { throw new NoWay(`${name}: ${(e as Error).message}`); }
};
/** z between two surfaces over a disc. Both surfaces turn around the z axis. */
function around(low: Expr, high: Expr, R: number, inner = 0): Pick<Space, "ways" | "inside" | "reach" | "low" | "high" | "round"> {
  const [lo, hi] = [neat(polarize(low)), neat(polarize(high))];
  for (const e of [lo, hi]) if ([0.3, 1.1].some((t) => Math.abs(evaluate(e, { r: 0.6 * R, "θ": t }) - evaluate(e, { r: 0.6 * R, "θ": 2.2 })) > 1e-9)) throw new NoWay("המשטחים צריכים להיות סימטריים סביב ציר z, כלומר להיות תלויים רק ב-x²+y²");
  const rs = Array.from({ length: 41 }, (_, i) => inner + ((R - inner) * (i + 0.02)) / 40.04);
  const [a, b] = [rs.map((x) => evaluate(lo, { r: x, "θ": 0 })), rs.map((x) => evaluate(hi, { r: x, "θ": 0 }))];
  if (![...a, ...b].every(Number.isFinite)) throw new NoWay("אחד המשטחים לא מוגדר בכל העיגול");
  if (a.some((x, i) => x > b[i] + 1e-9)) throw new NoWay("המשטח התחתון צריך להיות מתחת לעליון בכל העיגול");
  return {
    ways: { cyl: { levels: [level("θ", 0, TAU), level("r", inner, R), level("z", lo, hi)], why: [
      `ישר שמקביל לציר $z$ נכנס לגוף ב-$z=${tex(lo)}$ ויוצא ממנו ב-$z=${tex(hi)}$.`,
      inner ? `ההיטל על מישור $xy$ הוא טבעת, ולכן $r$ עובר מ-$${numTex(inner)}$ עד $${numTex(R)}$.` : `ההיטל על מישור $xy$ הוא עיגול ברדיוס $${numTex(R)}$, ולכן $r$ עובר מ-$0$ עד $${numTex(R)}$.`, FULL,
    ] } },
    inside: (x, y, z) => { const p = Math.hypot(x, y); return p >= inner && p <= R && z >= evaluate(lo, { r: p, "θ": 0 }) && z <= evaluate(hi, { r: p, "θ": 0 }); },
    reach: R, low: Math.min(...a), high: Math.max(...b), round: true,
  };
}
const spherical = (from: number, to: number, angle: number, why: string): Way => ({
  levels: [level("θ", 0, TAU), level("φ", 0, angle), level("ρ", from, to)],
  why: [from ? `קרן מהראשית נכנסת לגוף ב-$\\rho=${numTex(from)}$ ויוצאת ב-$\\rho=${numTex(to)}$.` : `קרן מהראשית נמצאת בתוך הגוף עד $\\rho=${numTex(to)}$.`, why, FULL],
});
const WHOLE = "הזווית $\\varphi$ נמדדת מציר $z$ החיובי. בכדור שלם היא עוברת מ-$0$ (הקוטב העליון) עד $\\pi$ (התחתון).";
const HALF = "הזווית $\\varphi$ נמדדת מציר $z$ החיובי. בחצי העליון היא מגיעה רק עד מישור $xy$, כלומר עד $\\frac\\pi2$.";
const SPHERE = "הגוף חסום בספירות סביב הראשית, ובקואורדינטות כדוריות כל הגבולות הם מספרים.";
const ROUND = "הגוף סימטרי סביב ציר $z$ וההיטל שלו על מישור $xy$ הוא עיגול.";

export const BODIES: Kind[] = [
  {
    id: "box", title: "תיבה", parts: [{ label: "a (לאורך x)", initial: "1" }, { label: "b (לאורך y)", initial: "2" }, { label: "c (לאורך z)", initial: "3" }],
    build(v) {
      const [a, b, c] = v.map((s, i) => size(s, "abc"[i]));
      return {
        text: `התיבה $0\\le x\\le ${numTex(a)},\\ 0\\le y\\le ${numTex(b)},\\ 0\\le z\\le ${numTex(c)}$`, best: "cart", because: "הפאות מקבילות לצירים, ולכן כל הגבולות הם מספרים.",
        ways: { cart: { levels: [level("x", 0, a), level("y", 0, b), level("z", 0, c)], why: ["הגבולות של $z$ הם הבסיס התחתון והעליון.", "ההיטל על מישור $xy$ הוא מלבן.", ""] } },
        inside: (x, y, z) => x >= 0 && x <= a && y >= 0 && y <= b && z >= 0 && z <= c, reach: Math.max(a, b), sides: [0, a, 0, b], low: 0, high: c, round: false,
      };
    },
  },
  {
    id: "tetra", title: "פירמידה מתחת למישור, בתומן הראשון", parts: [{ label: "המישור", initial: "x+y+z=1", formula: true }],
    build([plane]) {
      const { cuts, g, region, latex } = readPlane(plane);
      const [a, b, c] = cuts;
      const side = region.high as Expr;
      return {
        text: `הפירמידה שחסומה במישורי הצירים ובמישור $${latex}$`, best: "cart", because: "כל הפאות הן מישורים, ולכן הגבולות הם ביטויים לינאריים.",
        ways: { cart: { levels: [level("x", 0, a), level("y", num(0), side), level("z", num(0), g)], why: [
          `ישר שמקביל לציר $z$ נכנס לגוף במישור $z=0$ ויוצא ממנו במישור הנתון, אחרי שמבודדים את $z$: $z=${tex(g)}$.`,
          `ההיטל על מישור $xy$ הוא משולש. מציבים $z=0$ במישור ומבודדים את $y$: $y=${tex(side)}$.`,
          `מציבים גם $y=0$ ומקבלים את הקצה $x=${numTex(a)}$.`,
        ] } },
        inside: (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x / a + y / b + z / c <= 1, reach: Math.max(a, b), sides: [0, a, 0, b], low: 0, high: c, round: false,
      };
    },
  },
  {
    id: "cylinder", title: "גליל", parts: [{ label: "הרדיוס", initial: "2" }, { label: "הגובה", initial: "3" }],
    build(v) {
      const [R, h] = [size(v[0], "הרדיוס"), size(v[1], "הגובה")];
      return { text: `הגליל $x^2+y^2\\le ${numTex(R * R)},\\ 0\\le z\\le ${numTex(h)}$`, best: "cyl", because: ROUND, ...around(num(0), constant(h), R) };
    },
  },
  {
    id: "cone", title: "חרוט שהקודקוד שלו בראשית", parts: [{ label: "רדיוס הבסיס", initial: "1" }, { label: "הגובה", initial: "1" }],
    build(v) {
      const [R, h] = [size(v[0], "הרדיוס"), size(v[1], "הגובה")];
      const low = scaled(h / R, root(sum([square(X), square(Y)])));
      const it = around(low, constant(h), R);
      const angle = Math.atan2(R, h);
      const known = [Math.PI / 6, Math.PI / 4, Math.PI / 3].some((a) => Math.abs(a - angle) < 1e-9);
      return {
        text: `החרוט $${tex(low)}\\le z\\le ${numTex(h)}$`, best: "cyl", because: ROUND, ...it,
        ways: { ...it.ways, ...(known ? { sph: { levels: [level("θ", 0, TAU), level("φ", 0, angle), level("ρ", num(0), bin("/", constant(h), call("cos", PH)))], why: [
          `קרן מהראשית יוצאת מהגוף דרך המישור $z=${numTex(h)}$. שם $\\rho\\cos\\varphi=${numTex(h)}$.`, `על המעטפת $\\tan\\varphi=\\frac{r}{z}=${numTex(R / h)}$, ולכן $\\varphi=${numTex(angle)}$.`, FULL] } } : {}) },
      };
    },
  },
  {
    id: "bowl", title: "קערה: מהפרבולואיד ועד מישור", parts: [{ label: "הגובה של המישור", initial: "4" }],
    build(v) {
      const h = size(v[0], "הגובה");
      const low = sum([square(X), square(Y)]);
      const it = around(low, constant(h), Math.sqrt(h));
      it.ways.cyl!.why[1] = `החיתוך של שני המשטחים: $x^2+y^2=${numTex(h)}$. זה מעגל, ולכן $r$ עובר מ-$0$ עד $${numTex(Math.sqrt(h))}$.`;
      return { text: `הגוף שחסום בפרבולואיד $z=x^2+y^2$ מלמטה ובמישור $z=${numTex(h)}$ מלמעלה`, best: "cyl", because: ROUND, ...it };
    },
  },
  {
    id: "dome", title: "כיפה: מתחת לפרבולואיד הפוך", parts: [{ label: "הגובה של הכיפה", initial: "4" }],
    build(v) {
      const h = size(v[0], "הגובה");
      const high = sum([constant(h), scaled(-1, square(X)), scaled(-1, square(Y))]);
      const it = around(num(0), high, Math.sqrt(h));
      it.ways.cyl!.why[1] = `החיתוך עם מישור $xy$: מציבים $z=0$ ומקבלים $x^2+y^2=${numTex(h)}$. לכן $r$ עובר מ-$0$ עד $${numTex(Math.sqrt(h))}$.`;
      return { text: `הגוף שמעל מישור $xy$ ומתחת לפרבולואיד $z=${numTex(h)}-x^2-y^2$`, best: "cyl", because: ROUND, ...it };
    },
  },
  {
    id: "between", title: "בין שני משטחים, מעל עיגול", parts: [{ label: "המשטח התחתון z", initial: "x^2+y^2", formula: true }, { label: "המשטח העליון z", initial: r`2-x^2-y^2`, formula: true }, { label: "רדיוס העיגול", initial: "1" }],
    build(v) {
      const [low, high, R] = [read(v[0], ["x", "y"], "המשטח התחתון"), read(v[1], ["x", "y"], "המשטח העליון"), size(v[2], "הרדיוס")];
      const it = around(low, high, R);
      const gap = evaluate(high, { x: R, y: 0 }) - evaluate(low, { x: R, y: 0 });
      if (Math.abs(gap) < 1e-9) it.ways.cyl!.why[1] = `משווים בין שני המשטחים: הם נחתכים במעגל $x^2+y^2=${numTex(R * R)}$. לכן $r$ עובר מ-$0$ עד $${numTex(R)}$.`;
      return { text: `הגוף $${tex(low)}\\le z\\le ${tex(high)}$ מעל העיגול $x^2+y^2\\le ${numTex(R * R)}$`, best: "cyl", because: ROUND, ...it };
    },
  },
  {
    id: "ball", title: "כדור", parts: [{ label: "הרדיוס", initial: "1" }],
    build(v) {
      const R = size(v[0], "הרדיוס");
      const cap = root(sum([constant(R * R), scaled(-1, square(X)), scaled(-1, square(Y))]));
      const it = around(scaled(-1, cap), cap, R);
      return { text: `הכדור $x^2+y^2+z^2\\le ${numTex(R * R)}$`, best: "sph", because: SPHERE, ...it, ways: { sph: spherical(0, R, Math.PI, WHOLE), ...it.ways } };
    },
  },
  {
    id: "half", title: "חצי כדור עליון", parts: [{ label: "הרדיוס", initial: "2" }],
    build(v) {
      const R = size(v[0], "הרדיוס");
      const cap = root(sum([constant(R * R), scaled(-1, square(X)), scaled(-1, square(Y))]));
      const it = around(num(0), cap, R);
      return { text: `חצי הכדור $x^2+y^2+z^2\\le ${numTex(R * R)},\\ z\\ge0$`, best: "sph", because: SPHERE, ...it, ways: { sph: spherical(0, R, Math.PI / 2, HALF), ...it.ways } };
    },
  },
  {
    id: "shell", title: "קליפה בין שתי ספירות", parts: [{ label: "הרדיוס הפנימי", initial: "1" }, { label: "הרדיוס החיצוני", initial: "2" }],
    build(v) {
      const [a, b] = [size(v[0], "הרדיוס הפנימי"), size(v[1], "הרדיוס החיצוני")];
      if (a >= b) throw new NoWay("הרדיוס הפנימי צריך להיות קטן מהחיצוני");
      return {
        text: `הקליפה $${numTex(a * a)}\\le x^2+y^2+z^2\\le ${numTex(b * b)}$`, best: "sph", because: SPHERE, ways: { sph: spherical(a, b, Math.PI, WHOLE) },
        inside: (x, y, z) => { const p = Math.hypot(x, y, z); return p >= a && p <= b; }, reach: b, low: -b, high: b, round: true,
      };
    },
  },
  {
    id: "icecream", title: "גביע גלידה: חרוט עם כיפה של כדור", parts: [{ label: "רדיוס הכדור", initial: "2" }, { label: "הזווית מציר z", initial: "π/4" }],
    build(v) {
      const [R, a] = [size(v[0], "הרדיוס"), size(v[1], "הזווית")];
      if (a >= Math.PI / 2) throw new NoWay("הזווית צריכה להיות קטנה מ-π/2");
      const k = 1 / Math.tan(a);
      const it = around(scaled(k, root(sum([square(X), square(Y)]))), root(sum([constant(R * R), scaled(-1, square(X)), scaled(-1, square(Y))])), R * Math.sin(a));
      return {
        text: `הגוף שמעל החרוט $z=${tex(scaled(k, root(sum([square(X), square(Y)]))))}$ ובתוך הכדור $x^2+y^2+z^2\\le ${numTex(R * R)}$`, best: "sph", because: "החרוט הוא $\\varphi=\\text{קבוע}$ והספירה היא $\\rho=\\text{קבוע}$, ולכן בקואורדינטות כדוריות כל הגבולות הם מספרים.",
        ...it, ways: { sph: spherical(0, R, a, `על החרוט $\\tan\\varphi=\\frac{r}{z}=${numTex(Math.tan(a))}$, ולכן $\\varphi$ עובר מ-$0$ (ציר $z$) עד $${numTex(a)}$.`), ...it.ways },
      };
    },
  },
  {
    id: "hole", title: "כדור עם קדח גלילי", parts: [{ label: "רדיוס הכדור", initial: "2" }, { label: "רדיוס הקדח", initial: "1" }],
    build(v) {
      const [R, a] = [size(v[0], "רדיוס הכדור"), size(v[1], "רדיוס הקדח")];
      if (a >= R) throw new NoWay("הקדח צריך להיות צר מהכדור");
      const cap = root(sum([constant(R * R), scaled(-1, square(X)), scaled(-1, square(Y))]));
      return { text: `הכדור $x^2+y^2+z^2\\le ${numTex(R * R)}$ בלי הגליל $x^2+y^2<${numTex(a * a)}$`, best: "cyl", because: "הקדח הוא גליל סביב ציר $z$, ולכן הגבול $r=\\text{קבוע}$ נוח.", ...around(scaled(-1, cap), cap, R, a) };
    },
  },
  {
    id: "own", title: "גבולות שלי (קרטזיות)",
    parts: [{ label: "x מ-", initial: "0" }, { label: "x עד", initial: "1" }, { label: "y מ-", initial: "0", formula: true }, { label: "y עד", initial: "x", formula: true }, { label: "z מ-", initial: "0", formula: true }, { label: "z עד", initial: "x+y", formula: true }],
    build(v) {
      const [a, b] = [need(v[0], "x מ-"), need(v[1], "x עד")];
      if (!(a < b) || !Number.isFinite(b - a)) throw new NoWay("הגבולות של x צריכים להיות מספרים, מהקטן לגדול");
      const [g1, g2] = [read(v[2], ["x"], "הגבול התחתון של y"), read(v[3], ["x"], "הגבול העליון של y")];
      const [h1, h2] = [read(v[4], ["x", "y"], "הגבול התחתון של z"), read(v[5], ["x", "y"], "הגבול העליון של z")];
      const levels = [level("x", a, b), level("y", g1, g2), level("z", h1, h2)];
      let [reach, low, high] = [Math.max(Math.abs(a), Math.abs(b)), Infinity, -Infinity];
      let [near, far] = [Infinity, -Infinity];
      for (let i = 0; i <= 20; i++) for (let j = 0; j <= 20; j++) {
        const x = a + ((b - a) * (i + 0.01)) / 20.02;
        const [p, q] = [evaluate(g1, { x }), evaluate(g2, { x })];
        const y = p + ((q - p) * (j + 0.01)) / 20.02;
        const [s, t] = [evaluate(h1, { x, y }), evaluate(h2, { x, y })];
        if (![p, q, s, t].every(Number.isFinite)) throw new NoWay("אחד הגבולות לא מוגדר בכל התחום");
        if (p > q + 1e-9 || s > t + 1e-9) throw new NoWay(`הגבול התחתון של ${p > q + 1e-9 ? "y" : "z"} גדול מהעליון בחלק מהתחום`);
        [reach, low, high] = [Math.max(reach, Math.abs(p), Math.abs(q)), Math.min(low, s), Math.max(high, t)];
        [near, far] = [Math.min(near, p), Math.max(far, q)];
      }
      return {
        text: `הגוף $${levels.map((l) => `${numOrTex(l.lo)}\\le ${l.v}\\le ${numOrTex(l.hi)}`).join(",\\ ")}$`, best: "cart", because: "אלה הגבולות הנתונים.",
        ways: { cart: { levels, why: ["", "", ""] } }, reach, sides: [a, b, near, far], low, high, round: false,
        inside: (x, y, z) => x >= a && x <= b && y >= evaluate(g1, { x }) && y <= evaluate(g2, { x }) && z >= evaluate(h1, { x, y }) && z <= evaluate(h2, { x, y }),
      };
    },
  },
];
const numOrTex = (e: Expr) => rounded(tex(e).trim());
export const kindOf = (id: string) => BODIES.find((b) => b.id === id) ?? BODIES[0];
export const hasLetters = hasVariable;

/** x, y and z in each system. */
export const PLACES: Record<Sys, readonly Expr[]> = {
  cart: [X, Y, Z],
  cyl: [times(R_, call("cos", TH)), times(R_, call("sin", TH)), Z],
  sph: [times(RHO, call("sin", PH), call("cos", TH)), times(RHO, call("sin", PH), call("sin", TH)), times(RHO, call("cos", PH))],
};
/** The function in the new letters, in the shortest way. */
export function moved(f: Expr, sys: Sys): Expr {
  if (sys === "cart") return neat(f);
  if (sys === "cyl") return neat(polarize(f));
  const at = (p: number, a: number, t: number): Env => ({ "ρ": p, "φ": a, "θ": t });
  const full = put(f, ["x", "y", "z"], [...PLACES.sph]);
  const spots = [at(0.7, 0.4, 0.3), at(1.6, 1.2, 2.5), at(1.1, 2.3, 4.4), at(2.2, 0.9, 5.6)];
  const good = (e: Expr) => spots.every((s) => { const [a, b] = [evaluate(e, s), evaluate(full, s)]; return Math.abs(a - b) < 1e-9 * (1 + Math.abs(b)); });
  // a function of the distance only: x² + y² + z² = ρ²
  const far = neat(unroot(put(f, ["x", "y", "z"], [num(0), num(0), RHO])));
  if (good(far)) return far;
  const flat = neat(unroot(put(f, ["x", "y", "z"], [times(RHO, call("sin", PH)), num(0), times(RHO, call("cos", PH))])));
  if (good(flat)) return flat;
  return neat(full);
}
/** √(ρ²) = ρ, because ρ isn't negative. */
function unroot(e: Expr): Expr {
  if (e.t === "neg") return { t: "neg", a: unroot(e.a) };
  if (e.t === "bin") return { ...e, a: unroot(e.a), b: unroot(e.b) };
  if (e.t !== "call") return e;
  if (e.fn === "sqrt") {
    const s = (p: number) => evaluate(e, { "ρ": p, "φ": 0.8, "θ": 0 });
    const k = s(1);
    if (Number.isFinite(k) && [0.4, 1.7, 3].every((p) => Math.abs(s(p) - k * p) < 1e-9)) {
      if ([0.2, 1.4, 2.6].every((a) => Math.abs(evaluate(e, { "ρ": 1, "φ": a, "θ": 0 }) - k) < 1e-9)) return scaled(k, RHO);
      if ([0.2, 1.4, 2.6].every((a) => Math.abs(evaluate(e, { "ρ": 1, "φ": a, "θ": 0 }) - Math.sin(a)) < 1e-9)) return times(RHO, call("sin", PH));
    }
  }
  return { ...e, args: e.args.map(unroot) };
}
export const JACOBIAN: Record<Sys, Expr> = { cart: num(1), cyl: R_, sph: times(square(RHO), call("sin", PH)) };
