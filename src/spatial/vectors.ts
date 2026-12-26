import { Notes, NoWay } from "../steps/common";
import { angleOf, arrow, combo, cross, degreesTex, dot, dotTex, eq, isZero, lengthOf, minus, norm, normalOf, parallel, paren, planeThrough, plus, pointPlane, quotient, root, times, under, vec, W, zero, type V3 } from "./common";
import { PENS, type Scene } from "./scene";
import { degrees, readNumbers, readPoint, type SpaceAnswer } from "./space";

/** Vectors in coordinates: products, a projection, a point that divides a segment, and the volume of a pyramid. */

const r = String.raw;
const [U, V, N] = [under("u"), under("v"), under("n")];
const O: V3 = [0, 0, 0];
const done = (question: string, notes: Notes, answer: string, scene: Scene, verified = true): SpaceAnswer => ({ question, steps: notes.steps, answer, verified, scene });
const from = (v: V3, label: string, color?: string) => ({ a: O, b: v, arrow: true, label, color });
const pair = (uText: string, vText: string) => [readPoint(uText, "הווקטור u"), readPoint(vText, "הווקטור v")] as const;
const drawn = (u: V3, v: V3): Scene => ({ points: [], segments: [from(u, "u\u0332", PENS.first), from(v, "v\u0332", PENS.second)].filter((x) => !isZero(x.b)) });

/** AB = B − A, written out. */
function between(a: V3, b: V3, A: string, B: string, notes: Notes): V3 {
  const v = minus(b, a);
  notes.say("וקטור בין שתי נקודות: סוף פחות התחלה", r`${arrow(A + B)}=\left(${b.map((x, i) => `${W(x)}-${paren(a[i])}`).join(",\\ ")}\right)=${vec(v)}`);
  return v;
}

export function twoVectors(uText: string, vText: string): SpaceAnswer {
  const [u, v] = pair(uText, vText);
  const notes = new Notes();
  const s = dot(u, v);
  notes.say("הסכום וההפרש: מחברים ומחסרים כל שיעור בנפרד", r`${U}+${V}=${vec(plus(u, v))},\qquad ${U}-${V}=${vec(minus(u, v))}`);
  lengthOf(U, u, notes);
  lengthOf(V, v, notes);
  notes.say("המכפלה הסקלרית", r`${U}\cdot ${V}=${dotTex(u, v)}=${W(s)}`);
  let answer = r`${U}\cdot ${V}=${W(s)}`;
  if (isZero(u) || isZero(v)) notes.tell("אחד הווקטורים הוא וקטור האפס, ולכן אין זווית ביניהם.");
  else {
    angleOf(U, V, u, v, notes);
    answer += r`,\ \alpha${degreesTex(degrees(s / (norm(u) * norm(v))))}`;
    if (zero(s)) notes.tell("המכפלה הסקלרית היא אפס, ולכן **הווקטורים מאונכים**.");
    if (parallel(u, v)) { const i = u.findIndex((x) => !zero(x)); notes.tell(`$${V}=${combo([[v[i] / u[i], U]])}$, ולכן **הווקטורים מקבילים**.`); }
  }
  return done(`נתונים הווקטורים $${U}=${vec(u)}$ ו-$${V}=${vec(v)}$. מצא את הסכום, את ההפרש, את האורכים ואת הזווית ביניהם.`, notes, answer, drawn(u, v));
}

export function perpendicular(uText: string, vText: string): SpaceAnswer {
  const [u, v] = pair(uText, vText);
  const notes = new Notes();
  const n = normalOf(U, V, u, v, notes, false);
  const scene = drawn(u, v);
  if (isZero(n)) notes.tell("קיבלנו את וקטור האפס, ולכן **הווקטורים מקבילים** ואין להם נורמל אחד.");
  else {
    notes.say("בדיקה: המכפלה הסקלרית עם כל אחד מהם היא אפס", r`${N}\cdot ${U}=${dotTex(n, u)}=0,\qquad ${N}\cdot ${V}=${dotTex(n, v)}=0`);
    notes.say("שטח המקבילית שהם יוצרים", r`S=|${U}\times ${V}|=${root(dot(n, n))}`);
    notes.say("שטח המשולש הוא חצי מזה", r`S_{\triangle}${eq(norm(n) / 2)}`);
    // the parallelogram, and only the direction of the normal: its own length may be much bigger
    const sum = plus(u, v);
    scene.segments!.push({ a: u, b: sum, dashed: true }, { a: v, b: sum, dashed: true }, from(times(Math.max(norm(u), norm(v)) / norm(n), n), "n\u0332", PENS.third));
  }
  return done(`נתונים הווקטורים $${U}=${vec(u)}$ ו-$${V}=${vec(v)}$. מצא וקטור שמאונך לשניהם, ואת שטח המקבילית והמשולש שהם יוצרים.`, notes, isZero(n) ? r`${U}\parallel ${V}` : r`${N}=${vec(n)},\ S=${W(norm(n))}`, scene, zero(dot(n, u)) && zero(dot(n, v)));
}

export function projection(uText: string, vText: string): SpaceAnswer {
  const [u, v] = pair(uText, vText);
  if (isZero(v)) throw new NoWay("הווקטור v לא יכול להיות וקטור האפס");
  const notes = new Notes();
  const k = dot(u, v) / dot(v, v);
  const p = times(k, v);
  const rest = minus(u, p);
  notes.say(`ההיטל הוא כפולה של $${V}$, וההפרש מאונך ל-$${V}$`, r`\underline{p}=k${V},\qquad \left(${U}-k${V}\right)\cdot ${V}=0\ \Rightarrow\ k=\frac{${U}\cdot ${V}}{${V}\cdot ${V}}`);
  notes.say("המכפלות הסקלריות", r`${U}\cdot ${V}=${dotTex(u, v)}=${W(dot(u, v))},\qquad ${V}\cdot ${V}=${dotTex(v, v)}=${W(dot(v, v))}`);
  notes.say("המקדם", `k=${quotient(dot(u, v), dot(v, v))}`);
  notes.say(`ההיטל של $${U}$ על $${V}$`, r`\underline{p}=${W(k)}${vec(v)}=${vec(p)}`);
  notes.say(`החלק של $${U}$ שמאונך ל-$${V}$`, r`${U}-\underline{p}=${vec(rest)}`);
  notes.say("אורך ההיטל", r`|\underline{p}|=\frac{\left|${U}\cdot ${V}\right|}{|${V}|}${zero(k) ? "=0" : eq(norm(p))}`);
  const scene = drawn(u, v);
  if (!isZero(p)) scene.segments!.push(from(p, "p\u0332", PENS.third));
  if (!isZero(rest) && !isZero(p)) { scene.segments!.push({ a: p, b: u, dashed: true }); scene.right = [[p, O, u]]; }
  return done(`נתונים הווקטורים $${U}=${vec(u)}$ ו-$${V}=${vec(v)}$. מצא את ההיטל של $${U}$ על $${V}$.`, notes, r`\underline{p}=${vec(p)}`, scene, zero(dot(rest, v) / (1 + norm(v))));
}

export function division(aText: string, bText: string, ratio: string): SpaceAnswer {
  const [a, b] = [readPoint(aText, "הנקודה A"), readPoint(bText, "הנקודה B")];
  const [k, l] = readNumbers(ratio, ":", 2, "היחס AP:PB: כותבים שני מספרים, למשל 1:3");
  if (!(k > 0 && l > 0)) throw new NoWay("שני המספרים ביחס צריכים להיות חיוביים");
  const notes = new Notes();
  const ab = between(a, b, "A", "B", notes);
  if (isZero(ab)) throw new NoWay("A ו-B הן אותה נקודה, ולכן אין קטע");
  const t = k / (k + l);
  const p = plus(a, ab, t);
  notes.say("היחס מתחיל מ-$A$, ולכן $P$ נמצאת בחלק הזה של הדרך", r`${arrow("AP")}=\frac{${W(k)}}{${W(k)}+${W(l)}}${arrow("AB")}=${combo([[t, arrow("AB")]])}=${vec(times(t, ab))}`);
  notes.say("מוסיפים לנקודה $A$", r`P=${vec(a)}+${vec(times(t, ab))}=${vec(p)}`);
  const [d1, d2] = [norm(minus(p, a)), norm(minus(b, p))];
  notes.say("בדיקה: היחס בין הקטעים", r`|AP|:|PB|=${W(d1)}:${W(d2)}=${W(k)}:${W(l)}`);
  return done(`נתונות הנקודות $A${vec(a)}$ ו-$B${vec(b)}$. הנקודה $P$ על הקטע $AB$, ו-$AP:PB=${W(k)}:${W(l)}$. מצא את $P$.`, notes, `P=${vec(p)}`, { points: [{ p: a, name: "A" }, { p: b, name: "B" }, { p, name: "P", color: PENS.second }], segments: [{ a, b }] }, Math.abs(d1 * l - d2 * k) < 1e-7 * (1 + d1));
}

export function volume(aText: string, bText: string, cText: string, sText: string): SpaceAnswer {
  const [a, b, c, s] = [readPoint(aText, "הנקודה A"), readPoint(bText, "הנקודה B"), readPoint(cText, "הנקודה C"), readPoint(sText, "הנקודה S")];
  const base = planeThrough(a, b, c);
  const notes = new Notes();
  const u = between(a, b, "A", "B", notes);
  const v = between(a, c, "A", "C", notes);
  const w = between(a, s, "A", "S", notes);
  const n = normalOf(arrow("AB"), arrow("AC"), u, v, notes, false);
  const area = norm(n) / 2;
  notes.say("שטח הבסיס", r`S_{\triangle ABC}=\frac{1}{2}|${arrow("AB")}\times ${arrow("AC")}|=\frac{1}{2}\sqrt{${W(dot(n, n))}}${eq(area)}`);
  const m = dot(n, w);
  const h = Math.abs(m) / 2 / area;
  notes.say("הנפח לפי המכפלה המעורבת", r`V=\frac{1}{6}\left|\left(${arrow("AB")}\times ${arrow("AC")}\right)\cdot ${arrow("AS")}\right|=\frac{1}{6}\left|${dotTex(n, w)}\right|${zero(m) ? "=0" : eq(Math.abs(m) / 6)}`);
  const scene: Scene = { points: [{ p: a, name: "A" }, { p: b, name: "B" }, { p: c, name: "C" }, { p: s, name: "S" }], segments: ([[a, b], [b, c], [c, a], [a, s], [b, s], [c, s]] as const).map(([x, y]) => ({ a: x, b: y })) };
  if (zero(m)) notes.tell("הנפח הוא אפס: **ארבע הנקודות באותו מישור**.");
  else {
    notes.say("הגובה לבסיס", r`h=\frac{3V}{S}${eq(h)}`);
    const foot = plus(s, n, -m / dot(n, n));
    scene.points.push({ p: foot, name: "H" });
    scene.segments!.push({ a: s, b: foot, dashed: true, color: PENS.second });
  }
  return done(`נתונות הנקודות $A${vec(a)}$, $B${vec(b)}$, $C${vec(c)}$ ו-$S${vec(s)}$. חשב את שטח המשולש $ABC$, את נפח הפירמידה $SABC$ ואת הגובה לבסיס $ABC$.`, notes, r`S_{\triangle ABC}=${W(area)},\ V=${W(Math.abs(m) / 6)}${zero(m) ? "" : r`,\ h=${W(h)}`}`, scene, Math.abs(pointPlane(s, base) - h) < 1e-7 && zero(dot(cross(u, v), u)));
}
