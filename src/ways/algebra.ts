import { constant, fromPoly, toPoly, trim, type Poly } from "../analysis/poly";
import type { Expr } from "../investigate/expr";
import { close, degreeOf, gcd, Notes, tex, whole, type Solved } from "../steps/common";
import { exactSteps, wantsExact } from "../steps/exact";
import { solveExercise, type Exercise } from "../steps/read";
import { written } from "../steps/radical";
import { lengthOf, sameWay, working, type Way } from "./common";

const r = String.raw;
const T = (v: number) => tex(written(v).expr);
const root = (n: number) => { const k = Math.round(Math.sqrt(n)); return k * k === n ? k : null; };
const paren = (v: number) => (v < 0 ? r`\left(${T(v)}\right)` : T(v));

/** The other ways for the exercise of the tool "פתרון בצעדים". */
export function exerciseWays(e: Exercise, main: Solved): Way[] {
  if (e.kind === "equation") return quadraticWays(e.L, e.R, e.v, main);
  if (e.kind === "limit") return working([() => limitWay(e, main)]);
  if (e.kind === "simplify" && wantsExact(e.f)) return working([() => halfAngle(e, main)]);
  return [];
}

/** sin 15° by the half of 30°, where the first way used 45° − 30°. */
function halfAngle(e: Exercise & { kind: "simplify" }, main: Solved): Way | null {
  if (e.f.t !== "call") return null;
  const other = exactSteps(e.f, { degrees: e.degrees, half: true });
  if (sameWay(other.steps, main.steps)) return null;
  return { title: "חצי זווית", steps: other.steps, verified: other.verified && other.answer === main.answer, compare: "שתי הדרכים באותו אורך בערך. בסכום ובהפרש אין שורש בתוך שורש, ולכן קל יותר להגיע לתשובה הפשוטה. נוסחת חצי הזווית עובדת גם לזוויות שהן לא סכום של זוויות מהטבלה, כמו $22.5^{\\circ}$." };
}

/** ax² + bx + c = 0 by factoring, by completing the square and by the formula: the two that weren't used. */
export function quadraticWays(L: Expr, R: Expr, v: string, main: Solved): Way[] {
  const sides = [toPoly(L, v), toPoly(R, v)];
  if (!sides[0] || !sides[1]) return [];
  const moved = trim(Array.from({ length: Math.max(sides[0].length, sides[1].length) }, (_, i) => (sides[0]![i] ?? 0) - (sides[1]![i] ?? 0)));
  if (degreeOf(moved) !== 2) return [];
  let p = whole(moved);
  if (p[2] < 0) p = p.map((x) => (x === 0 ? 0 : -x));
  if (!p.every(Number.isInteger)) return [];
  const g = p.reduce((a, b) => gcd(a, b), 0);
  p = p.map((x) => x / g);
  const [c, b, a] = p;
  const D = b * b - 4 * a * c;
  const s = D >= 0 ? root(D) : null;
  const write = (q: Poly) => tex(fromPoly(q, v));
  const said = main.steps.map((x) => x.why ?? "").join(" ");
  const first = /נוסחת השורשים|דיסקרימיננטה/.test(said) ? "formula" : /גורם משותף|מפרקים|פירוק/.test(said) ? "factor" : /שורש/.test(said) ? "root" : "";
  const xs = D < 0 ? [] : [...new Set([(-b - Math.sqrt(D)) / (2 * a), (-b + Math.sqrt(D)) / (2 * a)])];
  // the first way has the same roots
  const agree = (list: readonly number[]) => (main.solutions ? main.solutions.length === list.length && main.solutions.every((o) => list.some((x) => close(o[v]?.value ?? NaN, x))) : !xs.length || xs.every((x) => close(a * x * x + b * x + c, 0))) && list.length === xs.length && list.every((x) => xs.some((y) => close(x, y)));
  const start = () => {
    const notes = new Notes();
    notes.say("המשוואה", `${tex(L)}=${tex(R)}`);
    notes.say("מעבירים הכול לאגף אחד", `${write(p)}=0`);
    return notes;
  };
  const answer = (notes: Notes, list: readonly number[]) => {
    const sorted = [...list].sort((x, y) => x - y);
    notes.aside("הפתרונות", sorted.length > 1 ? sorted.map((x, i) => `${v}_{${i + 1}}=${T(x)}`).join(r`,\quad `) : `${v}=${T(sorted[0])}`);
  };

  const factoring = (): Way | null => {
    if (first === "factor" || s === null) return null;
    const notes = start();
    // two brackets with whole numbers: (px + q)(tx + u)
    let pair: [Poly, Poly] | null = null;
    if (!b) {
      const [k, m] = [root(a), root(-c)];
      if (k === null || m === null) return null;
      pair = [[-m, k], [m, k]];
      notes.aside("הפרש ריבועים: $A^2-B^2=(A-B)(A+B)$", r`\left(${write([-m, k])}\right)\left(${write([m, k])}\right)=0`);
    } else if (!c) {
      pair = [[0, 1], [b, a]];
      notes.aside("מוציאים גורם משותף", r`${v}\left(${write([b, a])}\right)=0`);
    } else {
      const [m, n] = [(b - s) / 2, (b + s) / 2];
      if (!Number.isInteger(m) || !Number.isInteger(n)) return null;
      if (!D) {
        const [k, q] = [root(a), root(c)];
        if (k === null || q === null) return null;
        notes.aside(r`ריבוע של דו־איבר: $A^2${b < 0 ? "-" : "+"}2AB+B^2$`, r`\left(${write([b < 0 ? -q : q, k])}\right)^2=0`);
        notes.aside("ריבוע שווה לאפס רק כשהביטוי עצמו שווה לאפס", `${write([b < 0 ? -q : q, k])}=0`);
      } else if (a === 1) {
        pair = [[m, 1], [n, 1]];
        notes.aside(r`מחפשים שני מספרים שמכפלתם $${T(c)}$ וסכומם $${T(b)}$`, r`${paren(m)}\cdot ${paren(n)}=${T(c)},\qquad ${paren(m)}+${paren(n)}=${T(b)}`);
        notes.aside("ולכן הפירוק הוא", r`\left(${write(pair[0])}\right)\left(${write(pair[1])}\right)=0`);
      } else {
        // ax² + mx + nx + c, in pairs
        const k = gcd(a, m);
        const one: Poly = [m / k, a / k];
        const u = n / one[1];
        pair = [one, [u, k]];
        notes.aside(r`מחפשים שני מספרים שמכפלתם $a\cdot c=${T(a * c)}$ וסכומם $b=${T(b)}$`, r`${paren(m)}\cdot ${paren(n)}=${T(a * c)},\qquad ${paren(m)}+${paren(n)}=${T(b)}`);
        const signed = (x: number, tail: string) => `${x < 0 ? "-" : "+"}${Math.abs(x) === 1 && tail ? "" : Math.abs(x)}${tail}`;
        notes.aside("מפצלים את האיבר האמצעי", `${tex(fromPoly([0, 0, a], v))}${signed(m, v)}${signed(n, v)}${signed(c, "")}=0`);
        const lead = tex(fromPoly([0, k], v));
        notes.aside("מוציאים גורם משותף מכל זוג", r`${lead}\left(${write(one)}\right)${Math.abs(u) === 1 ? (u < 0 ? "-" : "+") : signed(u, "")}\left(${write(one)}\right)=0`);
        notes.aside("הסוגריים הם גורם משותף", r`\left(${write(one)}\right)\left(${write(pair[1])}\right)=0`);
      }
    }
    if (pair) notes.aside("מכפלה שווה לאפס כשאחד הגורמים שווה לאפס", pair.map((q) => `${write(q)}=0`).join(r`\ \lor\ `));
    const found = pair ? pair.map((q) => -q[0] / q[1]) : [-b / (2 * a)];
    answer(notes, found);
    const compare = first === "root"
      ? "הדרך הראשונה קצרה יותר: מוציאים שורש בשורה אחת. היתרון של הפירוק הוא שאי אפשר לשכוח את הפתרון השלילי."
      : a === 1 || !b || !c
      ? "כאן הפירוק קצר יותר מנוסחת השורשים: השורשים הם מספרים שלמים, ורואים אותם כמעט בלי חישוב. כשהשורשים הם לא מספרים רציונליים אין פירוק כזה, והנוסחה עובדת תמיד."
      : r`כאן הנוסחה קצרה יותר: המקדם של $${v}^2$ הוא לא 1, וצריך לחפש את הפיצול של האיבר האמצעי. הפירוק טוב כשמצמצמים שבר או פותרים אי־שוויון.`;
    return { title: "פירוק לגורמים", steps: notes.steps, verified: agree(found), compare };
  };

  const square = (): Way | null => {
    if (!b) return null;
    const notes = start();
    if (a !== 1) notes.aside(r`מחלקים ב-$${a}$, כדי שהמקדם של $${v}^2$ יהיה 1`, `${write([c / a, b / a, 1])}=0`);
    const h = b / a / 2;
    const q = h * h - c / a;
    if (c) notes.aside("מעבירים את המספר החופשי", `${write([0, b / a, 1])}=${T(-c / a)}`);
    notes.aside(r`מוסיפים לשני האגפים את ריבוע חצי המקדם של $${v}$`, r`${write([0, b / a, 1])}+${square2(h)}=${c ? `${T(-c / a)}+` : ""}${square2(h)}`);
    notes.aside("באגף שמאל יש ריבוע שלם", r`\left(${write([h, 1])}\right)^2=${T(q)}`);
    const top = `כך רואים גם את קודקוד הפרבולה: $\\left(${T(-h)},\\ ${T(c - (b * b) / (4 * a))}\\right)$.`;
    if (q < -1e-12) {
      notes.tell("ריבוע לא יכול להיות שלילי, ולכן **אין פתרון**.");
      return { title: "השלמה לריבוע", steps: notes.steps, verified: agree([]), compare: `הדיסקרימיננטה קצרה יותר, כי היא חישוב אחד. ההשלמה לריבוע מראה **למה** אין פתרון. ${top}` };
    }
    const found = Math.abs(q) < 1e-12 ? [-h] : [-h - Math.sqrt(q), -h + Math.sqrt(q)];
    if (found.length > 1) notes.aside("מוציאים שורש משני האגפים. יש שתי אפשרויות", r`${write([h, 1])}=\pm ${T(Math.sqrt(q))}`);
    else notes.aside("ריבוע שווה לאפס רק כשהביטוי עצמו שווה לאפס", `${write([h, 1])}=0`);
    answer(notes, found);
    const even = Number.isInteger(h) && Number.isInteger(c / a);
    return { title: "השלמה לריבוע", steps: notes.steps, verified: agree(found), compare: `${even ? "כאן ההשלמה לריבוע ונוסחת השורשים קצרות בערך באותה מידה, כי אין שברים." : "כאן נוסחת השורשים קצרה יותר, כי בהשלמה לריבוע יש שברים."} ${top}` };
  };

  const formula = (): Way | null => {
    if (first === "formula") return null;
    const notes = start();
    notes.aside("המקדמים", `a=${a},\\quad b=${T(b)},\\quad c=${T(c)}`);
    if (D < 0) {
      notes.aside("הדיסקרימיננטה שלילית, ולכן אין פתרון ממשי", r`\Delta=b^2-4ac=${paren(b)}^2-4\cdot ${a}\cdot ${paren(c)}=${D}<0`);
      return { title: "נוסחת השורשים", steps: notes.steps, verified: agree([]), compare: "הדרך הראשונה קצרה יותר: ריבוע שלילי רואים מיד." };
    }
    const S = tex(written(Math.sqrt(D)).expr);
    notes.aside("נוסחת השורשים", r`${v}_{1,2}=\frac{-b\pm\sqrt{b^2-4ac}}{2a}=\frac{${T(-b)}\pm\sqrt{${paren(b)}^2-4\cdot ${a}\cdot ${paren(c)}}}{${2 * a}}=\frac{${b ? T(-b) : ""}\pm ${S}}{${2 * a}}`);
    answer(notes, xs);
    return { title: "נוסחת השורשים", steps: notes.steps, verified: agree(xs), compare: `הדרך הראשונה קצרה יותר, כי ${!c ? "אין מספר חופשי" : !b ? r`אין איבר עם $${v}$` : "הפירוק נוח"}. הנוסחה עובדת תמיד, גם כשאין קיצור דרך.` };
  };
  return working([factoring, square, formula]);
}
const square2 = (h: number) => { const s = tex(constant(Math.abs(h))); return /^\d+$/.test(s) ? `${s}^2` : r`\left(${s}\right)^2`; };

/** L'Hôpital, where the first way used algebra. */
function limitWay(e: Exercise & { kind: "limit" }, main: Solved): Way | null {
  const other = solveExercise(e, true);
  if (!other.usedRule || sameWay(other.steps, main.steps)) return null;
  const [n, m] = [lengthOf(main.steps), lengthOf(other.steps)];
  const times = other.steps.filter((s) => /לופיטל/.test(s.why ?? "")).length;
  const again = times > 1 ? ` כאן צריך להשתמש בכלל ${times} פעמים.` : "";
  const compare = m < n
    ? `כאן לופיטל קצר יותר: במקום לשנות את הביטוי גוזרים את המונה ואת המכנה בנפרד.${again} לפני כל שימוש צריך לבדוק שמתקבל $\\frac{0}{0}$ או $\\frac{\\infty}{\\infty}$.`
    : `${m > n ? "כאן הדרך הראשונה קצרה יותר, והיא לא דורשת נגזרת." : "כאן שתי הדרכים באותו אורך בערך."}${again} בלופיטל צריך לבדוק לפני כל שימוש שמתקבל $\\frac{0}{0}$ או $\\frac{\\infty}{\\infty}$.`;
  return { title: "כלל לופיטל", steps: other.steps, verified: other.verified && other.answer.replace(/\s/g, "") === main.answer.replace(/\s/g, ""), compare };
}
