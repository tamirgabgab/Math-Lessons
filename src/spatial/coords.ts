import { constant, scaled, total } from "../analysis/poly";
import { bin, num, variable, type Expr } from "../investigate/expr";
import { normalOf, pointPlane } from "./common";
import { Notes, NoWay, tex } from "../steps/common";
import { ALL, solveIt } from "../steps/equation";
import { solveSystem, type Pair } from "../steps/system";
import { PENS, type Scene } from "./scene";
import { at, cross, D, degrees, direction, dot, dotTex, eqD, eqW, lineTex, minus, near0, norm, normTex, onPlane, parallel, planeExpr, planeTex, plus, readLine, readPlane, readPoint, same, simplest, spanOf, V, value, W, type Line, type Plane, type Span, type SpaceAnswer, type V3 } from "./space";

const r = String.raw;
const t = variable("t");
const under = (s: string) => `\\underline{${s}}`;
const vector = (s: string) => `\\overrightarrow{${s}}`;
/** p + u·t, one coordinate. */
const moving = (p: number, u: number, v: Expr = t): Expr => (near0(u) ? constant(p) : total(near0(p) ? [scaled(u, v)] : [constant(p), scaled(u, v)]));
const movingTex = (l: Line, v: Expr = t) => `\\left(${l.p.map((p, i) => tex(moving(p, l.u[i], v))).join(",\\ ")}\\right)`;
const finish = (question: string, notes: Notes, answer: string, verified: boolean, scene: Scene): SpaceAnswer => ({ question, steps: notes.steps, answer, verified, scene });
/** The value of t. */
function solveT(L: Expr, R: Expr, notes: Notes, v = "t"): number {
  const found = solveIt(L, R, v, notes);
  if (found === ALL || found.length !== 1) throw new NoWay("לא הצלחתי לפתור את המשוואה עם הפרמטר");
  return found[0].value;
}
/** Σ c·e with brackets, as it is written and as an expression. */
function combination(parts: readonly { c: number; e: Expr }[], d = 0): { tex: string; e: Expr } {
  const text = parts.map(({ c, e }, i) => {
    const s = tex(e);
    const long = /[+-]/.test(s.replace(/\{[^{}]*\}/g, ""));
    const size = near0(Math.abs(c) - 1) ? (long && (c < 0 || i > 0) ? `\\left(${s}\\right)` : s) : `${W(Math.abs(c))}${long ? `\\left(${s}\\right)` : `\\cdot ${s}`}`;
    return `${c < 0 ? "-" : i ? "+" : ""}${size}`;
  }).join("");
  const all = parts.map(({ c, e }) => (near0(c - 1) ? e : bin("*", constant(c), e)));
  return { tex: `${text}${near0(d) ? "" : d < 0 ? W(d) : `+${W(d)}`}`, e: total(near0(d) ? all : [...all, constant(d)]) };
}

// ---------- points and lines ----------

export function lineThrough(aText: string, bText: string, cText = ""): SpaceAnswer {
  const [a, b] = [readPoint(aText, "הנקודה A"), readPoint(bText, "הנקודה B")];
  if (same(a, b)) throw new NoWay("A ו-B הן אותה נקודה, ולכן אין ישר אחד דרכן");
  const notes = new Notes();
  const ab = minus(b, a);
  notes.say("וקטור הכיוון הוא הווקטור שבין שתי הנקודות", `${vector("AB")}=B-A=${V(ab)}`);
  const u = direction(ab);
  if (!same(u, ab)) notes.say("אפשר לקחת וקטור מקביל עם מספרים קטנים יותר", `${under("u")}=${V(u)}`);
  const l = { p: a, u };
  notes.say("הצגה פרמטרית: נקודה על הישר ועוד $t$ פעמים וקטור הכיוון", lineTex(l));
  let answer = lineTex(l);
  const points = [{ p: a, name: "A" }, { p: b, name: "B" }];
  let q = `מצא הצגה פרמטרית של הישר שעובר דרך $A${V(a)}$ ו-$B${V(b)}$.`;
  let verified = same(at(l, dot(ab, u) / dot(u, u)), b);
  if (cText.trim()) {
    const c = readPoint(cText, "הנקודה C");
    q = `${q.slice(0, -1)}, ובדוק אם $C${V(c)}$ נמצאת עליו.`;
    points.push({ p: c, name: "C" });
    notes.say("בודקים אם יש $t$ אחד שמתאים לכל שלוש הקואורדינטות של $C$", `\\begin{cases} ${l.p.map((p, i) => `${tex(moving(p, u[i]))}=${W(c[i])}`).join(" \\\\ ")} \\end{cases}`);
    const i = u.findIndex((x) => !near0(x));
    const s = (c[i] - a[i]) / u[i];
    notes.aside(`מהמשוואה ה${["ראשונה", "שנייה", "שלישית"][i]}`, `t=${W(s)}`);
    const on = same(at(l, s), c);
    notes.aside("מציבים בהצגה הפרמטרית", `${V(at(l, s))}${on ? "=" : r`\ne `}${V(c)}`);
    notes.tell(on ? "**$C$ נמצאת על הישר**, ושלוש הנקודות על ישר אחד." : "**$C$ לא נמצאת על הישר.**");
    answer += on ? ",\\ C\\in\\ell" : ",\\ C\\notin\\ell";
    verified = verified && on === parallel(minus(c, a), ab);
  }
  return finish(q, notes, answer, verified, { points, lines: [{ ...l, name: "ℓ", marks: [a, b] }] });
}

/** The foot of the perpendicular from P to a line, the distance and the mirror image. */
function footOnLine(p: V3, l: Line, notes: Notes, name = "P"): { h: V3; d: number } {
  notes.say("נקודה כללית על הישר", `H=${movingTex(l)}`);
  const w = minus(l.p, p);
  notes.say(`הווקטור מ-$${name}$ אליה`, `${vector(`${name}H`)}=H-${name}=${movingTex({ p: w, u: l.u })}`);
  const parts = w.map((x, i) => ({ e: moving(x, l.u[i]), c: l.u[i] })).filter((x) => !near0(x.c));
  const L = combination(parts);
  notes.say("המרחק הקצר ביותר הוא האנך, ולכן המכפלה הסקלרית עם וקטור הכיוון היא אפס", `${vector(`${name}H`)}\\cdot${under("u")}=${L.tex}=0`);
  const s = solveT(L.e, num(0), notes);
  const h = at(l, s);
  notes.aside("מציבים ומוצאים את נקודת האנך", `H=${V(h)}`);
  const ph = minus(h, p);
  notes.aside("המרחק הוא אורך האנך", `${vector(`${name}H`)}=${V(ph)},\\quad d=${normTex(ph)}`);
  return { h, d: norm(ph) };
}
export function pointLine(pText: string, lText: string): SpaceAnswer {
  const [p, l] = [readPoint(pText, "הנקודה P"), readLine(lText, "הישר")];
  const notes = new Notes();
  notes.aside("הנתונים", `P${V(p)},\\quad \\ell:\\ ${lineTex(l)}`);
  const { h, d } = footOnLine(p, l, notes);
  const own = norm(cross(minus(p, l.p), l.u)) / norm(l.u);
  const verified = near0(dot(minus(h, p), l.u) / (1 + norm(l.u))) && Math.abs(own - d) < 1e-8 * (1 + d);
  const q = `מצא את המרחק של $P${V(p)}$ מהישר $${lineTex(l)}$, את נקודת האנך $H$ ואת הנקודה הסימטרית ל-$P$ ביחס לישר.`;
  if (near0(d)) { notes.tell("המרחק הוא אפס: **הנקודה נמצאת על הישר**."); return finish(q, notes, "d=0", verified, { points: [{ p, name: "P" }], lines: [{ ...l, name: "ℓ", marks: [p, l.p] }] }); }
  const m = plus(plus(h, h), p, -1);
  notes.aside("$H$ היא האמצע בין $P$ לנקודה הסימטרית $P'$", `P'=2H-P=${V(m)}`);
  return finish(q, notes, `d${eqW(d)},\\ H=${V(h)},\\ P'=${V(m)}`, verified, { points: [{ p, name: "P" }, { p: h, name: "H" }], lines: [{ ...l, name: "ℓ", marks: [h, l.p] }], segments: [{ a: p, b: h, color: PENS.second }], right: [[h, p, at(l, dot(minus(h, l.p), l.u) / dot(l.u, l.u) + 1)]] });
}

export function triangle(aText: string, bText: string, cText: string): SpaceAnswer {
  const [a, b, c] = [readPoint(aText, "הנקודה A"), readPoint(bText, "הנקודה B"), readPoint(cText, "הנקודה C")];
  const [u, v, w] = [minus(b, a), minus(c, a), minus(c, b)];
  if (norm(cross(u, v)) < 1e-9) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן אין משולש");
  const notes = new Notes();
  notes.aside("הווקטורים שיוצאים מ-$A$", `${vector("AB")}=${V(u)},\\quad ${vector("AC")}=${V(v)}`);
  notes.aside("האורכים", `AB=${normTex(u)}`);
  notes.aside("", `AC=${normTex(v)}`);
  notes.aside("", `BC=\\left|${V(w)}\\right|=${normTex(w)}`);
  const s = dot(u, v);
  notes.aside("המכפלה הסקלרית", `${vector("AB")}\\cdot${vector("AC")}=${dotTex(u, v)}=${W(s)}`);
  const cos = s / (norm(u) * norm(v));
  const A = degrees(cos);
  notes.aside("הזווית בין הווקטורים", `\\cos\\angle A=\\frac{${W(s)}}{${W(norm(u))}\\cdot ${W(norm(v))}}${eqW(cos)}\\ \\Rightarrow\\ \\angle A${eqD(A)}${D(A)}`);
  if (near0(s)) notes.tell("המכפלה הסקלרית היא אפס, ולכן **המשולש ישר־זווית**, והזווית הישרה ב-$A$.");
  const lengths = [norm(u), norm(v), norm(w)];
  const equal = (i: number, j: number) => Math.abs(lengths[i] - lengths[j]) < 1e-9;
  if (equal(0, 1) && equal(1, 2)) notes.tell("שלוש הצלעות שוות, ולכן **המשולש שווה־צלעות**.");
  else if (equal(0, 1) || equal(1, 2) || equal(0, 2)) notes.tell(`$${equal(0, 1) ? "AB=AC" : equal(1, 2) ? "AC=BC" : "AB=BC"}$, ולכן **המשולש שווה־שוקיים**.`);
  const area = norm(cross(u, v)) / 2;
  const sin2 = 1 - cos * cos;
  notes.aside("הסינוס של הזווית", `\\sin\\angle A=\\sqrt{1-\\cos^{2}\\angle A}=\\sqrt{${W(sin2)}}${W(Math.sqrt(sin2)) === `\\sqrt{${W(sin2)}}` ? "" : eqW(Math.sqrt(sin2))}`);
  notes.aside("שטח המשולש", `S=\\frac{1}{2}\\cdot AB\\cdot AC\\cdot\\sin\\angle A${eqW(area)}`);
  const verified = Math.abs(0.5 * norm(u) * norm(v) * Math.sqrt(sin2) - area) < 1e-8 * (1 + area);
  return finish(`נתונות הנקודות $A${V(a)}$, $B${V(b)}$, $C${V(c)}$. מצא את אורכי הצלעות של המשולש $ABC$, את $\\angle A$ ואת שטח המשולש.`, notes, `\\angle A${eqD(A)}${D(A)},\\ S${eqW(area)}`, verified, { points: [{ p: a, name: "A" }, { p: b, name: "B" }, { p: c, name: "C" }], segments: [{ a, b }, { a: b, b: c }, { a, b: c }] });
}

// ---------- planes ----------

/** How a normal is found: two scalar products that are zero (as in the 5-unit course), or a vector product. */
export type Way = "equations" | "product";
/** The normal, and the equation. */
function findPlane({ a, u, v, names, parametric }: Span, notes: Notes, way: Way): Plane {
  notes.aside(parametric ? "נקודה במישור ושני הכיוונים שבהצגה הפרמטרית" : "שני וקטורים במישור", `${parametric ? `${names[0]}${V(a)},\\quad ` : ""}${names[1]}=${V(u)},\\quad ${names[2]}=${V(v)}`);
  if (way === "product") return withPoint(normalOf(names[1], names[2], u, v, notes), a, names[0], notes);
  const X = ["a", "b", "c"].map(variable);
  const row = (w: V3) => `${tex(planeExpr({ n: w, d: 0 }))}=0`.replace(/x/g, "a").replace(/y/g, "b").replace(/z/g, "c");
  notes.say("הנורמל $\\underline{n}=(a,b,c)$ מאונך לשניהם, ולכן שתי המכפלות הסקלריות הן אפס", `\\begin{cases} ${row(u)} \\\\ ${row(v)} \\end{cases}`);
  const n = simplest(cross(u, v));
  // one letter is chosen, and the other two follow
  const i = [2, 1, 0].find((j) => !near0(n[j]))!;
  notes.aside(`שתי משוואות עם שלושה נעלמים: יש אינסוף נורמלים, כולם מקבילים. בוחרים $${tex(X[i])}=${W(n[i])}$ ופותרים`, `${under("n")}=${V(n)}`);
  notes.aside("בדיקה", `${under("n")}\\cdot${names[1]}=${dotTex(n, u)}=0,\\quad ${under("n")}\\cdot${names[2]}=${dotTex(n, v)}=0`);
  return withPoint(n, a, names[0], notes);
}
function withPoint(n: V3, a: V3, name: string, notes: Notes): Plane {
  const d = -dot(n, a) + 0;
  notes.say(`המקדמים של המשוואה הם הנורמל. מציבים את $${name}$ ומוצאים את $d$`, `${planeTex({ n, d: 0 }).replace("=0", "+d=0")}\\ \\Rightarrow\\ ${dotTex(n, a)}+d=0\\ \\Rightarrow\\ d=${W(d)}`);
  const p = { n, d };
  notes.say("משוואת המישור", planeTex(p));
  return p;
}
export function planeOfPoints(aText: string, bText: string, cText: string, way: Way = "equations"): SpaceAnswer {
  const [a, b, c] = [readPoint(aText, "הנקודה A"), readPoint(bText, "הנקודה B"), readPoint(cText, "הנקודה C")];
  if (parallel(minus(b, a), minus(c, a))) throw new NoWay("שלוש הנקודות על ישר אחד, ולכן הן לא קובעות מישור");
  const notes = new Notes();
  const p = findPlane(spanOf(a, b, c), notes, way);
  notes.aside("אפשר לכתוב גם הצגה פרמטרית", `\\underline{x}=${V(a)}+t${V(minus(b, a))}+s${V(minus(c, a))}`);
  return finish(`מצא את משוואת המישור שעובר דרך $A${V(a)}$, $B${V(b)}$, $C${V(c)}$.`, notes, planeTex(p), [a, b, c].every((x) => onPlane(p, x)), { points: [{ p: a, name: "A" }, { p: b, name: "B" }, { p: c, name: "C" }], segments: [{ a, b, color: PENS.first, arrow: true }, { a, b: c, color: PENS.first, arrow: true }], planes: [{ plane: p, name: "π", marks: [a, b, c] }] });
}
/** From x = P + t·u + s·v to an equation. */
export function planeOfSpan(text: string, way: Way = "equations"): SpaceAnswer {
  const { span } = readPlane(text, "המישור");
  if (!span?.parametric) throw new NoWay("כותבים הצגה פרמטרית: נקודה ושני כיוונים, למשל (1,0,2)+t(1,1,0)+s(0,1,1)");
  const { a, u, v } = span;
  const notes = new Notes();
  const p = findPlane(span, notes, way);
  const [b, c] = [plus(a, u), plus(a, v)];
  return finish(`מצא את משוואת המישור $\\underline{x}=${V(a)}+t${V(u)}+s${V(v)}$.`, notes, planeTex(p), [a, b, c, plus(b, v, -2)].every((x) => onPlane(p, x)), { points: [{ p: a, name: "P" }], segments: [{ a, b, color: PENS.first, arrow: true, label: "u\u0332" }, { a, b: c, color: PENS.first, arrow: true, label: "v\u0332" }], planes: [{ plane: p, name: "π", marks: [a, b, c] }] });
}
/** Through P, perpendicular to a line or parallel to a plane. */
export function planeOfNormal(pText: string, given: "line" | "plane", text: string): SpaceAnswer {
  const p = readPoint(pText, "הנקודה P");
  const notes = new Notes();
  const l = given === "line" ? readLine(text, "הישר") : null;
  const other = l ? null : readPlane(text, "המישור");
  const n = l ? direction(l.u) : other!.n;
  notes.say(l ? "המישור מאונך לישר, ולכן וקטור הכיוון של הישר הוא הנורמל" : "למישורים מקבילים יש אותו נורמל", `${under("n")}=${V(n)}`);
  const plane = withPoint(n, p, "P", notes);
  const verified = onPlane(plane, p) && parallel(plane.n, l ? l.u : other!.n);
  if (l) {
    const s = -value(plane, l.p) / dot(plane.n, l.u);
    const h = at(l, s);
    return finish(`מצא את משוואת המישור שעובר דרך $P${V(p)}$ ומאונך לישר $${lineTex(l)}$.`, notes, planeTex(plane), verified, { points: [{ p, name: "P" }], planes: [{ plane, name: "π", marks: [p, h] }], lines: [{ ...l, name: "ℓ", marks: [h, l.p] }] });
  }
  if (onPlane(other!, p)) notes.tell("$P$ נמצאת במישור הנתון, ולכן המישורים מתלכדים.");
  return finish(`מצא את משוואת המישור שעובר דרך $P${V(p)}$ ומקביל למישור $${planeTex(other!)}$.`, notes, planeTex(plane), verified, { points: [{ p, name: "P" }], planes: [{ plane, name: "π₁", marks: [p] }, { plane: other!, name: "π₂", marks: [p], color: PENS.first }] });
}

const absTex = (p: Plane, a: V3) => `\\frac{\\left|${p.n.map((c, i) => `${W(c).startsWith("-") && i ? `\\left(${W(c)}\\right)` : W(c)}\\cdot ${W(a[i]).startsWith("-") ? `\\left(${W(a[i])}\\right)` : W(a[i])}`).join("+")}${near0(p.d) ? "" : p.d < 0 ? W(p.d) : `+${W(p.d)}`}\\right|}{${normTex(p.n).replace(/(=|\\approx ).*$/, "")}}=\\frac{${W(Math.abs(value(p, a)))}}{${W(norm(p.n))}}`;
function distanceToPlane(a: V3, name: string, p: Plane, notes: Notes, why = `הנוסחה למרחק של $${name}$ מהמישור`): number {
  const d = Math.abs(value(p, a)) / norm(p.n);
  const last = `\\frac{${W(Math.abs(value(p, a)))}}{${W(norm(p.n))}}`;
  notes.say(why, `d=\\frac{\\left|ax_{0}+by_{0}+cz_{0}+d\\right|}{\\sqrt{a^{2}+b^{2}+c^{2}}}=${absTex(p, a)}${W(d) === last ? "" : eqW(d)}`);
  return d;
}
const readPlaneWith = (text: string, notes: Notes, way: Way, name = "המישור") => {
  const p = readPlane(text, name);
  if (p.span) { notes.tell(`תחילה מוצאים את משוואת ${name}.`); return findPlane(p.span, notes, way); }
  return p;
};
export function pointToPlane(pText: string, planeText: string, way: Way = "equations"): SpaceAnswer {
  const p = readPoint(pText, "הנקודה P");
  const notes = new Notes();
  const plane = readPlaneWith(planeText, notes, way);
  const q = `מצא את המרחק של $P${V(p)}$ מהמישור $${planeTex(plane)}$, את היטל $P$ על המישור ואת הנקודה הסימטרית לה.`;
  const d = distanceToPlane(p, "P", plane, notes);
  if (near0(d)) { notes.tell("המרחק הוא אפס: **הנקודה נמצאת במישור**."); return finish(q, notes, "d=0", onPlane(plane, p), { points: [{ p, name: "P" }], planes: [{ plane, name: "π", marks: [p] }] }); }
  const l = { p, u: plane.n };
  notes.say("הישר דרך $P$ שמאונך למישור: הכיוון שלו הוא הנורמל", lineTex(l));
  const s = cut(l, plane, notes);
  const h = at(l, s);
  notes.aside("ההיטל", `H=${V(h)}`);
  const m = plus(plus(h, h), p, -1);
  notes.aside("$H$ היא האמצע בין $P$ לנקודה הסימטרית $P'$", `P'=2H-P=${V(m)}`);
  const verified = onPlane(plane, h) && Math.abs(norm(minus(p, h)) - pointPlane(p, plane)) < 1e-8 * (1 + d);
  return finish(q, notes, `d${eqW(d)},\\ H=${V(h)},\\ P'=${V(m)}`, verified, { points: [{ p, name: "P" }, { p: h, name: "H" }, { p: m, name: "P'" }], segments: [{ a: p, b: h, color: PENS.second }, { a: h, b: m, dashed: true }], planes: [{ plane, name: "π", marks: [h] }] });
}
/** The value of t where a line meets a plane. */
function cut(l: Line, plane: Plane, notes: Notes): number {
  const parts = plane.n.map((c, i) => ({ c, e: moving(l.p[i], l.u[i]) })).filter((x) => !near0(x.c));
  const L = combination(parts, plane.d);
  notes.say("מציבים את הנקודה הכללית של הישר במשוואת המישור", `${L.tex}=0`);
  return solveT(L.e, num(0), notes);
}

// ---------- mutual position ----------

const sinCos = (u: V3, v: V3) => Math.abs(dot(u, v)) / (norm(u) * norm(v));
function angleBetween(u: V3, v: V3, names: [string, string], notes: Notes, fn: "cos" | "sin", why: string): number {
  const c = sinCos(u, v);
  const a = fn === "cos" ? degrees(c) : 90 - degrees(c);
  notes.aside(why, `\\${fn}\\alpha=\\frac{\\left|${under(names[0])}\\cdot${under(names[1])}\\right|}{\\left|${under(names[0])}\\right|\\left|${under(names[1])}\\right|}=\\frac{\\left|${dotTex(u, v)}\\right|}{${W(norm(u))}\\cdot ${W(norm(v))}}${eqW(c)}\\ \\Rightarrow\\ \\alpha${eqD(a)}${D(a)}`);
  return a;
}
export function twoLines(aText: string, bText: string, way: Way = "equations"): SpaceAnswer {
  const [l, m] = [readLine(aText, "הישר הראשון"), readLine(bText, "הישר השני")];
  const notes = new Notes();
  const s = variable("s");
  notes.aside("שני הישרים, כל אחד עם פרמטר משלו", `\\ell_{1}:\\ ${lineTex(l)},\\quad \\ell_{2}:\\ ${lineTex(m, "s")}`);
  const q = `קבע את המצב ההדדי בין הישרים $\\ell_{1}:\\ ${lineTex(l)}$ ו-$\\ell_{2}:\\ ${lineTex(m, "s")}$, ומצא את הזווית ואת המרחק ביניהם.`;
  const scene = (marks: [V3[], V3[]], more: Partial<Scene> = {}): Scene => ({ points: [], lines: [{ ...l, name: "ℓ₁", marks: marks[0] }, { ...m, name: "ℓ₂", marks: marks[1], color: PENS.second }], ...more });
  const w = minus(m.p, l.p);
  if (parallel(l.u, m.u)) {
    const i = l.u.findIndex((x) => !near0(x));
    notes.aside("משווים את וקטורי הכיוון", `${V(m.u)}=${W(m.u[i] / l.u[i])}\\cdot ${V(l.u)}`);
    if (parallel(w, l.u)) {
      notes.tell("וקטורי הכיוון מקבילים, והנקודה של $\\ell_2$ נמצאת גם על $\\ell_1$. **הישרים מתלכדים.**");
      return finish(q, notes, "הישרים מתלכדים", true, scene([[l.p, m.p], [l.p]]));
    }
    notes.tell("וקטורי הכיוון מקבילים, והנקודה של $\\ell_2$ לא נמצאת על $\\ell_1$. **הישרים מקבילים**, והזווית ביניהם $0^{\\circ}$.");
    notes.tell(`המרחק בין ישרים מקבילים הוא המרחק של נקודה אחת מהישר השני. לוקחים את $P${V(m.p)}$ מ-$\\ell_2$.`);
    const { h, d } = footOnLine(m.p, l, notes);
    return finish(q, notes, `\\ell_{1}\\parallel\\ell_{2},\\ d${eqW(d)}`, Math.abs(norm(cross(w, l.u)) / norm(l.u) - d) < 1e-8 * (1 + d), scene([[l.p, h], [m.p]], { points: [{ p: m.p, name: "P" }, { p: h, name: "H" }], segments: [{ a: m.p, b: h, dashed: true }] }));
  }
  notes.tell("וקטורי הכיוון לא מקבילים (אחד לא כפולה של השני), ולכן הישרים **נחתכים או מצטלבים**.");
  const pairs = l.p.map((x, i): Pair => [moving(x, l.u[i]), moving(m.p[i], m.u[i], s)]);
  notes.say("משווים את הקואורדינטות", `\\begin{cases} ${pairs.map(([a, b]) => `${tex(a)}=${tex(b)}`).join(" \\\\ ")} \\end{cases}`);
  const n = cross(l.u, m.u);
  // two equations whose determinant isn't zero
  const [i, j, k] = ([[0, 1, 2], [0, 2, 1], [1, 2, 0]] as const).find(([, , x]) => !near0(n[x]))!;
  const ORDER = ["הראשונה", "השנייה", "השלישית"];
  const solved = solveSystem([pairs[i], pairs[j]]);
  notes.tell(`פותרים את שתי המשוואות ${ORDER[i]} ו${ORDER[j]}:`);
  notes.steps.push(...solved.steps.slice(1));
  const [T, S] = [solved.solutions![0].t.value, solved.solutions![0].s.value];
  const [x, y] = [at(l, T), at(m, S)];
  const meet = near0(x[k] - y[k]);
  notes.aside(`בודקים במשוואה ${ORDER[k]}`, `${W(x[k])}${meet ? "=" : r`\ne `}${W(y[k])}`);
  const distance = Math.abs(dot(w, n)) / norm(n);
  if (meet) {
    notes.tell(`כל המשוואות מתקיימות. **הישרים נחתכים** בנקודה $${V(x)}$.`);
    const a = angleBetween(l.u, m.u, ["u", "v"], notes, "cos", "הזווית בין הישרים היא הזווית החדה בין וקטורי הכיוון");
    return finish(q, notes, `${V(x)},\\ \\alpha${eqD(a)}${D(a)}`, same(x, y) && distance < 1e-8, scene([[x, l.p], [x, m.p]], { points: [{ p: x, name: "P" }] }));
  }
  notes.tell("המשוואה לא מתקיימת, ולכן אין נקודה משותפת. **הישרים מצטלבים.**");
  const a = angleBetween(l.u, m.u, ["u", "v"], notes, "cos", "הזווית בין הישרים היא הזווית החדה בין וקטורי הכיוון");
  const nn = simplest(n);
  if (way === "product") {
    notes.tell("המרחק: בונים מישור שמכיל את $\\ell_1$ ומקביל ל-$\\ell_2$. הנורמל שלו מאונך לשני וקטורי הכיוון.");
    normalOf(under("u"), under("v"), l.u, m.u, notes);
  } else notes.say("המרחק: בונים מישור שמכיל את $\\ell_1$ ומקביל ל-$\\ell_2$. הנורמל שלו מאונך לשני וקטורי הכיוון", `${under("n")}\\cdot${under("u")}=0,\\ ${under("n")}\\cdot${under("v")}=0\\ \\Rightarrow\\ ${under("n")}=${V(nn)}`);
  const plane = withPoint(nn, l.p, "P_1", notes);
  const d = distanceToPlane(m.p, "P_2", plane, notes, "המרחק בין הישרים הוא המרחק של נקודה מ-$\\ell_2$ מהמישור הזה");
  // the common perpendicular
  const [uu, uv, vv, uw, vw] = [dot(l.u, l.u), dot(l.u, m.u), dot(m.u, m.u), dot(l.u, w), dot(m.u, w)];
  const det = uu * vv - uv * uv;
  const [e, f] = [at(l, (uw * vv - uv * vw) / det), at(m, (uv * uw - uu * vw) / det)];
  return finish(q, notes, `\\text{מצטלבים},\\ \\alpha${eqD(a)}${D(a)},\\ d${eqW(d)}`, Math.abs(norm(minus(e, f)) - d) < 1e-8 * (1 + d), scene([[e, l.p], [f, m.p]], { segments: [{ a: e, b: f, dashed: true, label: "d", color: PENS.third }] }));
}

export function lineAndPlane(lText: string, pText: string, way: Way = "equations"): SpaceAnswer {
  const l = readLine(lText, "הישר");
  const notes = new Notes();
  const plane = readPlaneWith(pText, notes, way);
  const q = `קבע את המצב ההדדי בין הישר $\\ell:\\ ${lineTex(l)}$ למישור $\\pi:\\ ${planeTex(plane)}$, ומצא את הזווית ביניהם.`;
  const s = dot(l.u, plane.n);
  notes.aside("המכפלה הסקלרית של וקטור הכיוון עם הנורמל", `${under("u")}\\cdot${under("n")}=${dotTex(l.u, plane.n)}=${W(s)}`);
  if (near0(s)) {
    notes.tell("היא אפס, ולכן הישר מאונך לנורמל: הוא **מקביל למישור או מוכל בו**. בודקים נקודה אחת מהישר.");
    const v = value(plane, l.p);
    notes.aside(`מציבים את $P${V(l.p)}$ במשוואת המישור`, `${W(v)}${near0(v) ? "=0" : r`\ne 0`}`);
    if (near0(v)) { notes.tell("**הישר מוכל במישור.**"); return finish(q, notes, "\\ell\\subset\\pi", onPlane(plane, at(l, 3.7)), { points: [], planes: [{ plane, name: "π", marks: [l.p, at(l, 1)] }], lines: [{ ...l, name: "ℓ", marks: [l.p] }] }); }
    notes.tell("**הישר מקביל למישור.** המרחק ביניהם הוא המרחק של כל נקודה של הישר מהמישור.");
    const d = distanceToPlane(l.p, "P", plane, notes);
    const h = plus(l.p, plane.n, -v / dot(plane.n, plane.n));
    return finish(q, notes, `\\ell\\parallel\\pi,\\ d${eqW(d)}`, Math.abs(pointPlane(at(l, 2.3), plane) - d) < 1e-8 * (1 + d), { points: [{ p: l.p, name: "P" }], planes: [{ plane, name: "π", marks: [h] }], lines: [{ ...l, name: "ℓ", marks: [l.p] }], segments: [{ a: l.p, b: h, dashed: true }] });
  }
  notes.tell("היא שונה מאפס, ולכן **הישר חותך את המישור** בנקודה אחת.");
  notes.say("נקודה כללית על הישר", movingTex(l));
  const x = at(l, cut(l, plane, notes));
  notes.aside("נקודת החיתוך", `${V(x)}`);
  if (parallel(l.u, plane.n)) notes.tell("וקטור הכיוון מקביל לנורמל, ולכן **הישר מאונך למישור**.");
  const a = angleBetween(l.u, plane.n, ["u", "n"], notes, "sin", "הזווית בין ישר למישור משלימה ל-$90^{\\circ}$ את הזווית עם הנורמל, ולכן כאן יש סינוס");
  const foot = plus(l.p, plane.n, -value(plane, l.p) / dot(plane.n, plane.n));
  return finish(q, notes, `P=${V(x)},\\ \\alpha${eqD(a)}${D(a)}`, onPlane(plane, x) && parallel(minus(x, l.p), l.u), { points: [{ p: x, name: "P" }], planes: [{ plane, name: "π", marks: [x, foot] }], lines: [{ ...l, name: "ℓ", marks: [x, l.p] }] });
}

export function twoPlanes(aText: string, bText: string, way: Way = "equations"): SpaceAnswer {
  const notes = new Notes();
  const p = readPlaneWith(aText, notes, way, "המישור הראשון");
  const o = readPlaneWith(bText, notes, way, "המישור השני");
  const q = `קבע את המצב ההדדי בין המישורים $\\pi_{1}:\\ ${planeTex(p)}$ ו-$\\pi_{2}:\\ ${planeTex(o)}$, ומצא את הזווית ביניהם.`;
  notes.aside("הנורמלים", `${under("n_{1}")}=${V(p.n)},\\quad ${under("n_{2}")}=${V(o.n)}`);
  const i = [2, 1, 0].find((j) => !near0(p.n[j]))!;
  /** A point of p. */
  const point = [0, 0, 0].map((_, j) => (j === i ? -p.d / p.n[i] + 0 : 0)) as unknown as V3;
  if (parallel(p.n, o.n)) {
    notes.tell("הנורמלים מקבילים, ולכן המישורים **מקבילים או מתלכדים**. לוקחים נקודה אחת מ-$\\pi_1$.");
    notes.aside("נקודה של $\\pi_1$", `P${V(point)}`);
    const v = value(o, point);
    notes.aside("מציבים אותה ב-$\\pi_2$", `${W(v)}${near0(v) ? "=0" : r`\ne 0`}`);
    if (near0(v)) { notes.tell("**המישורים מתלכדים.**"); return finish(q, notes, "\\pi_{1}=\\pi_{2}", true, { points: [{ p: point, name: "P" }], planes: [{ plane: p, name: "π", marks: [point] }] }); }
    notes.tell("**המישורים מקבילים.** המרחק ביניהם הוא המרחק של $P$ מ-$\\pi_2$.");
    const d = distanceToPlane(point, "P", o, notes);
    const h = plus(point, o.n, -v / dot(o.n, o.n));
    return finish(q, notes, `\\pi_{1}\\parallel\\pi_{2},\\ d${eqW(d)}`, Math.abs(norm(minus(h, point)) - d) < 1e-8 * (1 + d) && onPlane(o, h), { points: [{ p: point, name: "P" }], planes: [{ plane: p, name: "π₁", marks: [point] }, { plane: o, name: "π₂", marks: [h], color: PENS.first }], segments: [{ a: point, b: h, dashed: true }] });
  }
  notes.tell("הנורמלים לא מקבילים, ולכן **המישורים נחתכים בישר**.");
  const a = angleBetween(p.n, o.n, ["n_{1}", "n_{2}"], notes, "cos", "הזווית בין המישורים היא הזווית החדה בין הנורמלים");
  if (near0(dot(p.n, o.n))) notes.tell("**המישורים מאונכים.**");
  // two points of the common line, each with a chosen value for one letter; or one point and the vector product
  const n = cross(p.n, o.n);
  const j = [2, 1, 0].find((x) => !near0(n[x]))!;
  const name = "xyz"[j];
  const without = (x: Plane, v: number): Plane => ({ n: x.n.map((c, i) => (i === j ? 0 : c)) as unknown as V3, d: x.d + v * x.n[j] });
  const pick = (v: number): V3 => {
    const pairs = [p, o].map((x): Pair => [planeExpr(without(x, v)), num(0)]);
    notes.say(`מוצאים נקודה משותפת: מציבים $${name}=${v}$ בשתי המשוואות`, `\\begin{cases} ${pairs.map(([L]) => `${tex(L)}=0`).join(" \\\\ ")} \\end{cases}`);
    const s = solveSystem(pairs);
    notes.steps.push(...s.steps.slice(1));
    const at0 = ["x", "y", "z"].map((k) => (k === name ? v : s.solutions![0][k].value)) as unknown as V3;
    notes.aside("הנקודה", V(at0));
    return at0;
  };
  let l: Line;
  if (way === "product") {
    notes.tell("ישר החיתוך נמצא בשני המישורים, ולכן הוא מאונך לשני הנורמלים. הכיוון שלו הוא המכפלה הווקטורית שלהם.");
    const u = simplest(n);
    notes.say("הכיוון של ישר החיתוך", `${under("n_{1}")}\\times ${under("n_{2}")}=${V(n)}${same(u, n) ? "" : `\\ \\Rightarrow\\ ${under("u")}=${V(u)}`}`);
    l = { p: pick(0), u };
    notes.aside("ישר החיתוך עובר דרך הנקודה, בכיוון שמצאנו", lineTex(l));
  } else {
    const A = pick(0);
    l = { p: A, u: direction(minus(pick(1), A)) };
    notes.aside("ישר החיתוך עובר דרך שתי הנקודות", lineTex(l));
  }
  const [A, B] = [l.p, at(l, 1)];
  return finish(q, notes, `\\alpha${eqD(a)}${D(a)},\\ ${lineTex(l)}`, [0, 1.3, -4].every((x) => onPlane(p, at(l, x)) && onPlane(o, at(l, x))), { points: [], planes: [{ plane: p, name: "π₁", marks: [A, B] }, { plane: o, name: "π₂", marks: [A, B], color: PENS.first }], lines: [{ ...l, name: "ℓ", marks: [A, B], color: PENS.second }] });
}
