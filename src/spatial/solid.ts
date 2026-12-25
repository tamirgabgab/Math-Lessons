import type { Skeleton } from "../probability/shapes";
import { Notes, NoWay } from "../steps/common";
import { drawCone, drawSolid, PENS, type Solid } from "./scene";
import { D, degrees, dot, eqD, exact, minus, norm, W, type V3 } from "./space";
import type { Solved } from "../steps/common";

const r = String.raw;
export type SolidKind = "box" | "pyramid4" | "pyramid3" | "prism" | "cone";
export type Third = "height" | "edge" | "apothem" | "edgeAngle" | "faceAngle" | "diagonal" | "diagonalAngle" | "slant" | "slantAngle";
export interface SolidInput {
  kind: SolidKind;
  /** The sizes of the base: AB and BC, the side of the triangle, AB, AC and ∠A, or the radius. */
  base: readonly number[];
  third: Third;
  value: number;
  /** "" or a letter that every length is a multiple of. */
  unit: string;
  angles: boolean;
  areas: boolean;
  volume: boolean;
}
export interface SolidAnswer extends Solved { question: string; drawing: Skeleton[] }
export const THIRDS: Record<SolidKind, readonly (readonly [Third, string])[]> = {
  box: [["height", "הגובה AA'"], ["diagonal", "אלכסון התיבה AC'"], ["diagonalAngle", "הזווית בין AC' לבסיס"]],
  pyramid4: [["height", "הגובה SO"], ["edge", "המקצוע הצדדי SB"], ["apothem", "גובה הפאה SM"], ["edgeAngle", "הזווית בין SB לבסיס"], ["faceAngle", "הזווית בין הפאה SBC לבסיס"]],
  pyramid3: [["height", "הגובה SO"], ["edge", "המקצוע הצדדי SB"], ["apothem", "גובה הפאה SM"], ["edgeAngle", "הזווית בין SB לבסיס"], ["faceAngle", "הזווית בין הפאה SBC לבסיס"]],
  prism: [["height", "הגובה AA'"], ["diagonal", "אלכסון הפאה BA'"], ["diagonalAngle", "הזווית בין BA' לבסיס"]],
  cone: [["height", "הגובה SO"], ["slant", "הקו היוצר SA"], ["slantAngle", "הזווית בין SA לבסיס"]],
};
export const isAngle = (t: Third) => t === "edgeAngle" || t === "faceAngle" || t === "diagonalAngle" || t === "slantAngle";
const TITLES: Record<SolidKind, string> = { box: "תיבה", pyramid4: "פירמידה ישרה שבסיסה מלבן", pyramid3: "פירמידה ישרה שבסיסה משולש שווה־צלעות", prism: "מנסרה ישרה משולשת", cone: "חרוט ישר" };
const SIDE = "S_{\\text{מעטפת}}";
const FULL = "S_{\\text{פנים}}";
const deg = (x: number) => (x * Math.PI) / 180;

/** Writes a solution whose lengths are all multiples of one letter. */
class Work {
  notes = new Notes();
  constructor(private unit: string) {}
  /** A length (power 1), an area (2) or a volume (3). */
  L = (v: number, power = 1): string => {
    const s = W(v);
    if (!this.unit) return s;
    const u = power === 1 ? this.unit : `${this.unit}^{${power}}`;
    return s === "1" ? u : /[+-]/.test(s.replace(/\{[^{}]*\}/g, "")) ? `\\left(${s}\\right)${u}` : `${s}${u}`;
  };
  eq = (v: number, power = 1) => `${exact(v) ? "=" : "\\approx "}${this.L(v, power)}`;
  sq = (v: number) => { const s = this.L(v); return /^[\d.]+$|^[a-z]$/.test(s) ? `${s}^{2}` : `\\left(${s}\\right)^{2}`; };
  /** The longest side of a right triangle. */
  long(why: string, name: string, a: [string, number], b: [string, number]): number {
    const v = Math.hypot(a[1], b[1]);
    this.notes.say(why, `${name}=\\sqrt{${a[0]}^{2}+${b[0]}^{2}}=\\sqrt{${this.sq(a[1])}+${this.sq(b[1])}}${this.eq(v)}`);
    return v;
  }
  /** Another side of it. */
  short(why: string, name: string, c: [string, number], b: [string, number]): number {
    if (c[1] <= b[1] + 1e-12) throw new NoWay(`אין גוף כזה: ${c[0]} הוא היתר במשולש ישר־זווית, ולכן הוא צריך להיות ארוך מ-${b[0]} (${Number(b[1].toFixed(3))})`);
    const v = Math.sqrt(c[1] ** 2 - b[1] ** 2);
    this.notes.say(why, `${name}=\\sqrt{${c[0]}^{2}-${b[0]}^{2}}=\\sqrt{${this.sq(c[1])}-${this.sq(b[1])}}${this.eq(v)}`);
    return v;
  }
  /** opposite = adjacent·tan α */
  byTan(why: string, name: string, adjacent: [string, number], angle: string, a: number): number {
    const v = adjacent[1] * Math.tan(deg(a));
    this.notes.say(why, `\\tan ${angle}=\\frac{${name}}{${adjacent[0]}}\\ \\Rightarrow\\ ${name}=${this.L(adjacent[1])}\\cdot\\tan ${D(a)}${this.eq(v)}`);
    return v;
  }
  angle(why: string, angle: string, opposite: [string, number], adjacent: [string, number]): number {
    const t = opposite[1] / adjacent[1];
    const a = (Math.atan(t) * 180) / Math.PI;
    const own = `\\frac{${this.L(opposite[1])}}{${this.L(adjacent[1])}}`;
    this.notes.say(why, `\\tan ${angle}=\\frac{${opposite[0]}}{${adjacent[0]}}=${own}${`\\frac{${W(opposite[1])}}{${W(adjacent[1])}}` === W(t) && !this.unit || W(t).includes("\\sqrt{\\frac") ? "" : `${exact(t) ? "=" : "\\approx "}${W(t)}`}\\ \\Rightarrow\\ ${angle}${eqD(a)}${D(a)}`);
    return a;
  }
  is(why: string, formula: string, v: number, power = 1) {
    this.notes.aside(why, `${formula}${formula.endsWith(`=${this.L(v, power)}`) ? "" : this.eq(v, power)}`);
    return v;
  }
}
const far = (a: V3, b: V3) => norm(minus(a, b));
const angleAt = (v: V3, a: V3, b: V3) => degrees(dot(minus(a, v), minus(b, v)) / (far(a, v) * far(b, v)));
const near = (a: number, b: number) => Math.abs(a - b) < 1e-7 * (1 + Math.abs(a));

export function solveSolid(i: SolidInput): SolidAnswer {
  if (i.base.some((x) => !(x > 0) || !Number.isFinite(x)) || !(i.value > 0) || !Number.isFinite(i.value)) throw new NoWay("כל הגדלים צריכים להיות מספרים חיוביים");
  if (isAngle(i.third) && i.value >= 90) throw new NoWay("הזווית עם הבסיס צריכה להיות קטנה מ-90 מעלות");
  if (!THIRDS[i.kind].some(([t]) => t === i.third)) throw new NoWay("הנתון השלישי לא מתאים לגוף הזה");
  const w = new Work(i.unit);
  const asked = [...(i.angles ? ["הזוויות"] : []), ...(i.areas ? [i.kind === "box" ? "שטח הפנים" : "שטח המעטפת ושטח הפנים"] : []), ...(i.volume ? ["הנפח"] : [])];
  const third = THIRDS[i.kind].find(([t]) => t === i.third)![1].replace(/[A-Z][A-Z']+/g, (m) => `$${m}$`);
  const given = `${third} ${isAngle(i.third) ? "היא" : "הוא"} $${isAngle(i.third) ? D(i.value) : w.L(i.value)}$`;
  const ask = `מצא את ${[i.kind === "box" || i.kind === "prism" ? (i.third === "height" ? "האלכסונים" : "הגובה והאלכסונים") : "האורכים", ...asked].join(", ").replace(/, ([^,]*)$/, " ואת $1")}.`;
  const make = { box, pyramid4, pyramid3, prism, cone }[i.kind](i, w);
  return { question: `${i.kind === "cone" ? "נתון" : "נתונה"} ${i.kind === "pyramid4" && near(i.base[0], i.base[1]) ? "פירמידה ישרה שבסיסה ריבוע" : TITLES[i.kind]}${make.base}. ${given}. ${ask}`, steps: w.notes.steps, answer: make.answer, verified: make.verified, drawing: make.drawing, note: make.rough ? "חלק מהערכים מעוגלים." : undefined };
}
interface Made { base: string; answer: string; verified: boolean; drawing: Skeleton[]; rough: boolean }

function box(i: SolidInput, w: Work): Made {
  const [a, b] = i.base;
  const { L } = w;
  w.notes.tell("בסיס התיבה הוא מלבן, והמקצוע $AA'$ מאונך לו. לכן המשולש $ACC'$ ישר־זווית.");
  const d = w.long("אלכסון הבסיס, במשולש הישר־זווית $ABC$", "AC", ["AB", a], ["BC", b]);
  const h = i.third === "height" ? i.value : i.third === "diagonal" ? w.short("הגובה, במשולש $ACC'$", "CC'", ["AC'", i.value], ["AC", d]) : w.byTan("הזווית בין ישר למישור היא הזווית בינו לבין ההיטל שלו. ההיטל של $AC'$ על הבסיס הוא $AC$", "CC'", ["AC", d], "\\angle C'AC", i.value);
  const D3 = i.third === "diagonal" ? i.value : w.long("אלכסון התיבה, במשולש $ACC'$", "AC'", ["AC", d], ["CC'", h]);
  let [base, side] = [0, 0];
  if (i.angles) {
    base = i.third === "diagonalAngle" ? i.value : w.angle("הזווית בין $AC'$ לבסיס היא הזווית שלו עם ההיטל $AC$", "\\angle C'AC", ["CC'", h], ["AC", d]);
    const bc = w.long("ההיטל של $AC'$ על הפאה $BCC'B'$ הוא $BC'$, כי $AB$ מאונך לפאה", "BC'", ["BC", b], ["CC'", h]);
    side = w.angle("הזווית בין $AC'$ לפאה $BCC'B'$, במשולש הישר־זווית $ABC'$", "\\angle AC'B", ["AB", a], ["BC'", bc]);
  }
  const answer = [`h${w.eq(h)}`, `AC'${w.eq(D3)}`];
  if (i.areas) answer.push(`${FULL}${w.eq(w.is("שטח הפנים: שלושה זוגות של פאות", `${FULL}=2\\left(${L(a)}\\cdot ${L(b)}+${L(a)}\\cdot ${L(h)}+${L(b)}\\cdot ${L(h)}\\right)`, 2 * (a * b + a * h + b * h), 2), 2)}`);
  if (i.volume) answer.push(`V${w.eq(w.is("הנפח", `V=AB\\cdot BC\\cdot AA'=${L(a)}\\cdot ${L(b)}\\cdot ${L(h)}`, a * b * h, 3), 3)}`);
  const v: Record<string, V3> = { A: [0, 0, 0], B: [a, 0, 0], C: [a, b, 0], D: [0, b, 0], "A'": [0, 0, h], "B'": [a, 0, h], "C'": [a, b, h], "D'": [0, b, h] };
  const s: Solid = { vertices: v, faces: [["A", "B", "C", "D"], ["A'", "B'", "C'", "D'"], ["A", "B", "B'", "A'"], ["B", "C", "C'", "B'"], ["C", "D", "D'", "C'"], ["D", "A", "A'", "D'"]], segments: [{ from: "A", to: "C", color: PENS.first, dashed: true }, { from: "A", to: "C'", color: PENS.second }], right: [["C", "A", "C'"]], angles: [{ at: "A", from: "C", to: "C'", label: "α" }] };
  const verified = near(far(v.A, v["C'"]), D3) && (!i.angles || (near(angleAt(v.A, v.C, v["C'"]), base) && near(angleAt(v["C'"], v.A, v.B), side)));
  return { base: near(a, b) ? `, $AB=BC=${L(a)}$` : `, $AB=${L(a)}$, $BC=${L(b)}$`, answer: answer.join(",\\ "), verified, drawing: drawSolid(s), rough: !exact(h) || !exact(D3) };
}

/** Height, side edge and the height of a face: the two right triangles of every right pyramid. */
function pyramidParts(i: SolidInput, w: Work, R: [string, number], q: [string, number], halfSide: number) {
  w.notes.tell(`הגובה $SO$ מאונך לבסיס, ולכן יש שני משולשים ישרי־זווית שחוזרים בכל שאלה: $SOB$ (עם המקצוע הצדדי) ו-$SOM$ (עם גובה הפאה), כאשר $M$ היא אמצע $BC$.`);
  let [h, edge, m] = [0, 0, 0];
  if (i.third === "height") h = i.value;
  else if (i.third === "edge") { edge = i.value; h = w.short("הגובה, במשולש $SOB$", "SO", ["SB", edge], R); }
  else if (i.third === "apothem") { m = i.value; h = w.short("הגובה, במשולש $SOM$", "SO", ["SM", m], q); }
  else if (i.third === "edgeAngle") h = w.byTan("ההיטל של $SB$ על הבסיס הוא $OB$, ולכן הזווית הנתונה היא $\\angle SBO$", "SO", R, "\\angle SBO", i.value);
  else h = w.byTan("$SM\\perp BC$ וגם $OM\\perp BC$, ולכן הזווית בין הפאה לבסיס היא $\\angle SMO$", "SO", q, "\\angle SMO", i.value);
  if (!edge) edge = w.long("המקצוע הצדדי, במשולש $SOB$", "SB", ["SO", h], R);
  if (!m) m = w.long("גובה הפאה $SBC$, במשולש $SOM$", "SM", ["SO", h], q);
  const angles = { edge: 0, face: 0, top: 0 };
  if (i.angles) {
    angles.edge = i.third === "edgeAngle" ? i.value : w.angle("הזווית בין המקצוע הצדדי לבסיס: ההיטל של $SB$ הוא $OB$", "\\angle SBO", ["SO", h], R);
    angles.face = i.third === "faceAngle" ? i.value : w.angle("הזווית בין הפאה $SBC$ לבסיס: $SM\\perp BC$ וגם $OM\\perp BC$", "\\angle SMO", ["SO", h], q);
    const half = (Math.atan(halfSide / m) * 180) / Math.PI;
    w.notes.aside("זווית הראש של הפאה $SBC$, במשולש הישר־זווית $SMB$", `\\tan\\frac{\\angle BSC}{2}=\\frac{MB}{SM}=\\frac{${w.L(halfSide)}}{${w.L(m)}}\\ \\Rightarrow\\ \\angle BSC=2\\cdot ${D(half)}${eqD(2 * half)}${D(2 * half)}`);
    angles.top = 2 * half;
  }
  return { h, edge, m, angles };
}
function pyramid4(i: SolidInput, w: Work): Made {
  const [a, b] = i.base;
  const { L } = w;
  const square = near(a, b);
  const d = w.long("אלכסון הבסיס", "BD", ["AB", a], ["BC", b]);
  w.is("$O$ היא מרכז המלבן, אמצע האלכסון", "OB=\\frac{BD}{2}", d / 2);
  w.is("$OM$ מקביל ל-$AB$ ושווה לחצי ממנו", "OM=\\frac{AB}{2}", a / 2);
  const p = pyramidParts(i, w, ["OB", d / 2], ["OM", a / 2], b / 2);
  const answer = [`SO${w.eq(p.h)}`, `SB${w.eq(p.edge)}`, `SM${w.eq(p.m)}`];
  if (i.areas) {
    let side: number;
    if (square) side = w.is("שטח המעטפת: ארבעה משולשים שווים", `${SIDE}=4\\cdot\\frac{BC\\cdot SM}{2}=2\\cdot ${L(b)}\\cdot ${L(p.m)}`, 2 * b * p.m, 2);
    else {
      const n = w.long("הפאה $SAB$ שונה מהפאה $SBC$. הגובה שלה $SN$, במשולש $SON$ שבו $ON=\\frac{BC}{2}$", "SN", ["SO", p.h], ["ON", b / 2]);
      side = w.is("שטח המעטפת: שני זוגות של משולשים", `${SIDE}=2\\cdot\\frac{${L(b)}\\cdot ${L(p.m)}}{2}+2\\cdot\\frac{${L(a)}\\cdot ${L(n)}}{2}`, b * p.m + a * n, 2);
    }
    w.is("שטח הפנים: המעטפת והבסיס", `${FULL}=${SIDE}+AB\\cdot BC=${L(side, 2)}+${L(a * b, 2)}`, side + a * b, 2);
    answer.push(`${SIDE}${w.eq(side, 2)}`, `${FULL}${w.eq(side + a * b, 2)}`);
  }
  if (i.volume) answer.push(`V${w.eq(w.is("הנפח", `V=\\frac{AB\\cdot BC\\cdot SO}{3}=\\frac{${L(a)}\\cdot ${L(b)}\\cdot ${L(p.h)}}{3}`, (a * b * p.h) / 3, 3), 3)}`);
  const v: Record<string, V3> = { A: [0, 0, 0], B: [a, 0, 0], C: [a, b, 0], D: [0, b, 0], S: [a / 2, b / 2, p.h] };
  const O: V3 = [a / 2, b / 2, 0];
  const M: V3 = [a, b / 2, 0];
  const s: Solid = { vertices: v, faces: [["A", "B", "C", "D"], ["S", "A", "B"], ["S", "B", "C"], ["S", "C", "D"], ["S", "D", "A"]], points: { O, M }, segments: pyramidLines, right: [["O", "S", "M"]], angles: pyramidAngles };
  return { base: square ? `, $AB=BC=${L(a)}$` : `, $AB=${L(a)}$, $BC=${L(b)}$`, answer: answer.join(",\\ "), verified: checkPyramid(v, O, M, p, i.angles), drawing: drawSolid(s), rough: ![p.h, p.edge, p.m].every(exact) };
}
const pyramidLines: Solid["segments"] = [{ from: "S", to: "O", color: PENS.second, dashed: true }, { from: "O", to: "B", color: PENS.first, dashed: true }, { from: "O", to: "M", color: PENS.third, dashed: true }, { from: "S", to: "M", color: PENS.third }];
const pyramidAngles: Solid["angles"] = [{ at: "B", from: "O", to: "S", label: "α", color: PENS.first }, { at: "M", from: "O", to: "S", label: "β", color: PENS.third }];
const checkPyramid = (v: Record<string, V3>, O: V3, M: V3, p: ReturnType<typeof pyramidParts>, angles: boolean) =>
  near(far(v.S, v.B), p.edge) && near(far(v.S, M), p.m) && near(dot(minus(v.S, M), minus(v.C, v.B)), 0) && (!angles || (near(angleAt(v.B, O, v.S), p.angles.edge) && near(angleAt(M, O, v.S), p.angles.face) && near(angleAt(v.S, v.B, v.C), p.angles.top)));

function pyramid3(i: SolidInput, w: Work): Made {
  const [a] = i.base;
  const { L } = w;
  const t = w.short("הגובה של משולש הבסיס, במשולש $ABM$ ($M$ אמצע $BC$)", "AM", ["AB", a], ["BM", a / 2]);
  const R = w.is("$O$ היא מפגש התיכונים, והיא מחלקת כל תיכון ביחס $2:1$", "OB=OA=\\frac{2}{3}AM", (2 * t) / 3);
  const q = w.is("החלק הקטן של התיכון", "OM=\\frac{1}{3}AM", t / 3);
  const p = pyramidParts(i, w, ["OB", R], ["OM", q], a / 2);
  const area = (a * t) / 2;
  const answer = [`SO${w.eq(p.h)}`, `SB${w.eq(p.edge)}`, `SM${w.eq(p.m)}`];
  if (i.areas || i.volume) w.is("שטח הבסיס", `S=\\frac{BC\\cdot AM}{2}=\\frac{${L(a)}\\cdot ${L(t)}}{2}`, area, 2);
  if (i.areas) {
    const side = w.is("שטח המעטפת: שלושה משולשים שווים", `${SIDE}=3\\cdot\\frac{BC\\cdot SM}{2}=\\frac{3\\cdot ${L(a)}\\cdot ${L(p.m)}}{2}`, (3 * a * p.m) / 2, 2);
    w.is("שטח הפנים: המעטפת והבסיס", `${FULL}=${L(side, 2)}+${L(area, 2)}`, side + area, 2);
    answer.push(`${SIDE}${w.eq(side, 2)}`, `${FULL}${w.eq(side + area, 2)}`);
  }
  if (i.volume) answer.push(`V${w.eq(w.is("הנפח", `V=\\frac{S\\cdot SO}{3}=\\frac{1}{3}\\cdot ${L(area, 2)}\\cdot ${L(p.h)}`, (area * p.h) / 3, 3), 3)}`);
  // BC is on the right, towards the viewer
  const v: Record<string, V3> = { A: [0, a / 2, 0], B: [t, 0, 0], C: [t, a, 0], S: [(2 * t) / 3, a / 2, p.h] };
  const O: V3 = [(2 * t) / 3, a / 2, 0];
  const M: V3 = [t, a / 2, 0];
  const s: Solid = { vertices: v, faces: [["A", "B", "C"], ["S", "A", "B"], ["S", "B", "C"], ["S", "C", "A"]], points: { O, M }, segments: [...pyramidLines!, { from: "A", to: "O", dashed: true }], right: [["O", "S", "M"]], angles: pyramidAngles };
  return { base: `, צלע הבסיס $${L(a)}$`, answer: answer.join(",\\ "), verified: checkPyramid(v, O, M, p, i.angles), drawing: drawSolid(s), rough: ![p.h, p.edge, p.m].every(exact) };
}

function prism(i: SolidInput, w: Work): Made {
  const [c, b, A] = i.base;
  if (A >= 180) throw new NoWay("הזווית A צריכה להיות קטנה מ-180 מעלות");
  const { L } = w;
  const cos = Math.cos(deg(A));
  const a = Math.sqrt(b * b + c * c - 2 * b * c * cos);
  w.notes.say(near(A, 90) ? "הזווית ישרה, ולכן משפט פיתגורס" : "הצלע השלישית של הבסיס, במשפט הקוסינוסים", near(A, 90) ? `BC=\\sqrt{${w.sq(c)}+${w.sq(b)}}${w.eq(a)}` : `BC^{2}=${w.sq(c)}+${w.sq(b)}-2\\cdot ${L(c)}\\cdot ${L(b)}\\cdot\\cos ${D(A)}${w.eq(a * a, 2)}\\ \\Rightarrow\\ BC${w.eq(a)}`);
  const h = i.third === "height" ? i.value : i.third === "diagonal" ? w.short("$AA'$ מאונך לבסיס, ולכן המשולש $ABA'$ ישר־זווית", "AA'", ["BA'", i.value], ["AB", c]) : w.byTan("ההיטל של $BA'$ על הבסיס הוא $BA$, ולכן הזווית הנתונה היא $\\angle A'BA$", "AA'", ["AB", c], "\\angle A'BA", i.value);
  const p = i.third === "diagonal" ? i.value : w.long("אלכסון הפאה $ABB'A'$, במשולש הישר־זווית $ABA'$", "BA'", ["AB", c], ["AA'", h]);
  const q = w.long("אלכסון הפאה $ACC'A'$, במשולש $ACA'$", "CA'", ["AC", b], ["AA'", h]);
  const answer = [`AA'${w.eq(h)}`, `BA'${w.eq(p)}`, `CA'${w.eq(q)}`];
  let [low, high] = [0, 0];
  if (i.angles) {
    low = i.third === "diagonalAngle" ? i.value : w.angle("הזווית בין $BA'$ לבסיס: ההיטל שלו הוא $BA$", "\\angle A'BA", ["AA'", h], ["AB", c]);
    const x = (p * p + q * q - a * a) / (2 * p * q);
    high = degrees(x);
    w.notes.aside("הזווית בין שני האלכסונים, במשפט הקוסינוסים במשולש $BA'C$", `\\cos\\angle BA'C=\\frac{${w.sq(p)}+${w.sq(q)}-${w.sq(a)}}{2\\cdot ${L(p)}\\cdot ${L(q)}}${exact(x) ? "=" : r`\approx `}${W(x)}\\ \\Rightarrow\\ \\angle BA'C${eqD(high)}${D(high)}`);
  }
  const area = (b * c * Math.sin(deg(A))) / 2;
  if (i.areas || i.volume) w.is("שטח הבסיס", `S=\\frac{AB\\cdot AC\\cdot\\sin\\angle A}{2}=\\frac{${L(c)}\\cdot ${L(b)}\\cdot\\sin ${D(A)}}{2}`, area, 2);
  if (i.areas) {
    const side = w.is("שטח המעטפת: היקף הבסיס כפול הגובה", `${SIDE}=\\left(${L(c)}+${L(b)}+${L(a)}\\right)\\cdot ${L(h)}`, (a + b + c) * h, 2);
    w.is("שטח הפנים: המעטפת ושני הבסיסים", `${FULL}=${SIDE}+2S`, side + 2 * area, 2);
    answer.push(`${SIDE}${w.eq(side, 2)}`, `${FULL}${w.eq(side + 2 * area, 2)}`);
  }
  if (i.volume) answer.push(`V${w.eq(w.is("הנפח", `V=S\\cdot AA'=${L(area, 2)}\\cdot ${L(h)}`, area * h, 3), 3)}`);
  // B is in front, and A at the back on the left
  const turn = (len: number, t: number): V3 => [len * Math.cos(t), len * Math.sin(t), 0];
  const [B, C] = [turn(c, -0.5), turn(b, deg(A) - 0.5)];
  const up = ([p1, p2]: V3): V3 => [p1, p2, h];
  const v: Record<string, V3> = { A: [0, 0, 0], B, C, "A'": [0, 0, h], "B'": up(B), "C'": up(C) };
  const s: Solid = { vertices: v, faces: [["A", "B", "C"], ["A'", "B'", "C'"], ["A", "B", "B'", "A'"], ["B", "C", "C'", "B'"], ["C", "A", "A'", "C'"]], segments: [{ from: "B", to: "A'", color: PENS.second }, { from: "C", to: "A'", color: PENS.first, dashed: true }], right: [["A", "B", "A'"]], angles: [{ at: "B", from: "A", to: "A'", label: "α" }] };
  const verified = near(far(B, C), a) && near(far(B, v["A'"]), p) && near(far(C, v["A'"]), q) && (!i.angles || (near(angleAt(B, v.A, v["A'"]), low) && near(angleAt(v["A'"], B, C), high)));
  return { base: `, $AB=${L(c)}$, $AC=${L(b)}$, $\\angle A=${D(A)}$`, answer: answer.join(",\\ "), verified, drawing: drawSolid(s), rough: ![a, h, p, q].every(exact) };
}

function cone(i: SolidInput, w: Work): Made {
  const [R] = i.base;
  const { L } = w;
  w.notes.tell("הגובה $SO$ מאונך לבסיס, ולכן המשולש $SOA$ ישר־זווית. הניצבים הם הגובה והרדיוס, והיתר הוא הקו היוצר.");
  const h = i.third === "height" ? i.value : i.third === "slant" ? w.short("הגובה", "SO", ["SA", i.value], ["OA", R]) : w.byTan("הזווית בין הקו היוצר לבסיס היא $\\angle SAO$", "SO", ["OA", R], "\\angle SAO", i.value);
  const l = i.third === "slant" ? i.value : w.long("הקו היוצר", "SA", ["SO", h], ["OA", R]);
  let low = i.value;
  if (i.angles) {
    if (i.third !== "slantAngle") low = w.angle("הזווית בין הקו היוצר לבסיס", "\\angle SAO", ["SO", h], ["OA", R]);
    w.notes.aside("זווית הראש של החתך הצירי, שהוא משולש שווה־שוקיים", `180^{\\circ}-2\\cdot ${D(low)}${eqD(180 - 2 * low)}${D(180 - 2 * low)}`);
  }
  const answer = [`SO${w.eq(h)}`, `SA${w.eq(l)}`];
  /** Everything here is a multiple of π. */
  const pi = (v: number, power: number) => { const s = L(v, power); return s === "1" ? "\\pi" : i.unit ? s.replace(new RegExp(`${i.unit}\\^`), `\\pi ${i.unit}^`) : `${s}\\pi`; };
  const eqPi = (v: number, power: number) => `${exact(v) ? "=" : r`\approx `}${pi(v, power)}`;
  if (i.areas) {
    w.notes.aside("שטח המעטפת", `${SIDE}=\\pi\\cdot OA\\cdot SA=\\pi\\cdot ${L(R)}\\cdot ${L(l)}${eqPi(R * l, 2)}`);
    w.notes.aside("שטח הפנים: המעטפת והבסיס", `${FULL}=${SIDE}+\\pi\\cdot OA^{2}${eqPi(R * l + R * R, 2)}`);
    answer.push(`${SIDE}${eqPi(R * l, 2)}`, `${FULL}${eqPi(R * l + R * R, 2)}`);
  }
  if (i.volume) {
    w.notes.aside("הנפח", `V=\\frac{\\pi\\cdot OA^{2}\\cdot SO}{3}=\\frac{\\pi\\cdot ${w.sq(R)}\\cdot ${L(h)}}{3}${eqPi((R * R * h) / 3, 3)}`);
    answer.push(`V${eqPi((R * R * h) / 3, 3)}`);
  }
  const [S, A3, O3]: V3[] = [[0, 0, h], [R, 0, 0], [0, 0, 0]];
  return { base: `, רדיוס הבסיס $${L(R)}$`, answer: answer.join(",\\ "), verified: near(far(S, A3), l) && (!i.angles || near(angleAt(A3, S, O3), low)), drawing: drawCone(R, h, { r: "R", h: "h", l: "l", angle: "α" }), rough: !exact(h) || !exact(l) };
}
