import { bin, num, type Expr } from "../investigate/expr";
import { degree, fromPoly, polyDivide, polyMul, termsOf, toPoly, toRational, trim, type Poly } from "../analysis/poly";
import { at, fraction, isZero, Notes, NoWay, polyLcm, polySum, ratio, rounded, tex, whole, writePoly, type Solved } from "./common";
import { ALL, conditions, domainStep, edges, factored, solveIt } from "./equation";
import { between, sortRoots, writeSet, type Root } from "./sets";

export type Relation = "<" | ">" | "\\le " | "\\ge ";
const holds = (rel: Relation, y: number) => (rel === "<" ? y < 0 : rel === ">" ? y > 0 : rel === "\\le " ? y <= 0 : y >= 0);
const flip: Record<Relation, Relation> = { "<": ">", ">": "<", "\\le ": "\\ge ", "\\ge ": "\\le " };

/** Where the sign can change, and the sign on each part. */
export function signTable(name: string, v: string, points: readonly Root[], f: (x: number) => number, inDomain: (x: number) => boolean): string {
  const gaps = between(points);
  const mark = (x: number) => (!inDomain(x) || !Number.isFinite(f(x)) ? "\\times" : f(x) > 0 ? "+" : f(x) < 0 ? "-" : "0");
  const top: string[] = [];
  const row: string[] = [];
  gaps.forEach((x, i) => {
    top.push("\\quad\\quad");
    row.push(mark(x));
    const p = points[i];
    if (!p) return;
    top.push(tex(p.expr));
    const y = f(p.value);
    row.push(!inDomain(p.value) || !Number.isFinite(y) ? "\\times" : Math.abs(y) < 1e-7 ? "0" : mark(p.value));
  });
  return `\\begin{array}{|c|${"c|".repeat(top.length)}} \\hline ${[v, ...top].join(" & ")} \\\\ \\hline ${[name, ...row].join(" & ")} \\\\ \\hline \\end{array}`;
}

/** What another solver needs in order to go on from the answer. */
export interface Ineq extends Solved {
  /** Where the answer can change. */
  points: Root[];
  holds: (x: number) => boolean;
}

/** L rel R, in the steps that are written on a board. */
export function solveInequality(L: Expr, rel0: Relation, R: Expr, v: string): Ineq {
  let rel = rel0;
  const notes = new Notes();
  notes.say("אי־השוויון", `${tex(L)}${rel}${tex(R)}`);
  const D = bin("-", L, R);
  const { holds: inDomain, set } = domainStep(D, v, notes);
  const [l, r] = [toPoly(L, v), toPoly(R, v)];

  if (l && r) {
    const p = trim(polySum([l, r.map((c) => -c)]));
    if (degree(p) < 1) {
      const c = p[0] ?? 0;
      const yes = holds(rel, c);
      notes.say(`אחרי כינוס איברים הנעלם מצטמצם, ומתקבל ${yes ? "ביטוי נכון תמיד" : "ביטוי שאינו נכון"}`, `${tex(num(Number(c.toFixed(9))))}${rel}0`);
      return done(yes ? `${v}\\in\\mathbb{R}` : "\\varnothing");
    }
    if (degree(p) === 1) {
      const scale = [...l, ...r].map((c) => fraction(c)?.[1] ?? 1).reduce((m, d) => (m * d) / gcdOf(m, d), 1);
      if (scale > 1) notes.say(`כופלים ב-$${scale}$ (מספר חיובי, הסימן לא משתנה)`, `${writePoly(l.map((c) => c * scale), v)}${rel}${writePoly(r.map((c) => c * scale), v)}`);
      else if (/\\left\(/.test(tex(L) + tex(R))) notes.say("פותחים סוגריים", `${writePoly(l, v)}${rel}${writePoly(r, v)}`);
      const [b, a] = p.map((c) => c * scale);
      notes.say("מעבירים אגפים ומכנסים איברים דומים", `${writePoly([0, a], v)}${rel}${tex(ratio(-b, 1))}`);
      if (a < 0) rel = flip[rel];
      const q = whole(p);
      const x = ratio(-q[0], q[1]);
      if (a !== 1) notes.say(a < 0 ? `מחלקים ב-$${tex(ratio(a, 1))}$. המספר שלילי, ולכן הסימן מתהפך` : `מחלקים ב-$${tex(ratio(a, 1))}$. המספר חיובי, ולכן הסימן נשאר`, `${v}${rel}${tex(x)}`);
      return done(`${v}${rel}${tex(x)}`, [{ expr: x, value: -q[0] / q[1] }]);
    }
  }

  let f: Expr = D;
  let name = "f";
  const rational = toRational(D, v);
  const zeros: Root[] = [];
  if (rational) {
    let [n, d] = rational;
    if (degree(d) > 0) {
      ({ n, d } = join(D, v));
      const sign = d[d.length - 1] < 0 ? -1 : 1;
      const [top, bottom] = [factored(n.map((c) => c * sign), v), factored(d.map((c) => c * sign), v)];
      if (!isZero(R) || termsOf(L).length > 1) notes.say("מעבירים את הכול לאגף אחד ועושים מכנה משותף. אסור לכפול במכנה, כי הסימן שלו לא ידוע", `${tex(bin("/", fromPoly(n.map((c) => c * sign), v), bottom))}${rel}0`);
      f = bin("/", top, bottom);
      notes.say("מפרקים לגורמים", `${tex(f)}${rel}0`);
      if (degree(n) < 1) notes.aside("המונה לא מתאפס", `${tex(top)}\\ne 0`);
      else zeros.push(...solve(fromPoly(whole(n), v), "המונה מתאפס כאשר"));
      zeros.push(...(edges([{ e: bottom, rel: "\\ne " }], v) ?? []));
    } else {
      const p = trim(n.map((c) => c / d[0]));
      const lead = p[p.length - 1] < 0 ? -1 : 1;
      const w = whole(p);
      if (lead < 0) rel = flip[rel];
      f = fromPoly(w, v);
      if (tex(f) !== tex(L) || !isZero(R)) notes.say(lead < 0 ? "מעבירים את הכול לאגף אחד, כך שהמקדם המוביל חיובי" : "מעבירים את הכול לאגף אחד", `${tex(f)}${rel}0`);
      zeros.push(...solve(f, "מוצאים מתי הביטוי מתאפס"));
    }
    name = degree(d) > 0 ? "\\text{סימן השבר}" : tex(f);
  } else {
    if (!isZero(R)) notes.aside(`מסמנים את ההפרש ב-$f(${v})$. צריך $f(${v})${rel}0$`, `f(${v})=${tex(D)}`);
    name = isZero(R) ? tex(L) : `f(${v})`;
    notes.say("מוצאים מתי יש שוויון", `${tex(L)}=${tex(R)}`);
    const found = solveIt(L, R, v, notes);
    if (found === ALL) throw new NoWay("שני האגפים שווים תמיד");
    zeros.push(...found.filter((x) => inDomain(x.value) && Math.abs(at(D, v, x.value)) < 1e-6));
    const extra = edges(conditions(D), v);
    if (!extra) throw new NoWay("לא הצלחתי למצוא את תחום ההגדרה");
    zeros.push(...extra);
  }
  const points = sortRoots(zeros);
  const value = (x: number) => at(f, v, x);
  const fits = (x: number) => {
    const y = value(x);
    return inDomain(x) && Number.isFinite(y) && holds(rel, Math.abs(y) < 1e-9 ? 0 : y);
  };
  if (points.length) notes.aside("טבלת סימנים: מציבים מספר מכל תחום", signTable(name, v, points, value, inDomain));
  else notes.aside(`הביטוי לא מתאפס, ולכן הסימן שלו קבוע. בודקים בהצבה $${v}=0$`, inDomain(0) && Number.isFinite(value(0)) ? `${tex(f)}\\ \\to\\ ${tex(num(Number(value(0).toFixed(4))))}` : set);
  return done(writeSet(points, fits, v), points);

  function solve(e: Expr, why: string): Root[] {
    notes.say(why, `${tex(e)}=0`);
    const found = solveIt(e, num(0), v, notes);
    return found === ALL ? [] : found;
  }
  function done(answer: string, points: readonly Root[] = []): Ineq {
    if (answer === "\\varnothing") notes.tell("**אין פתרון.**");
    else notes.say("התשובה", answer);
    // the original, at many places
    const test = (x: number) => {
      const [a, b] = [at(L, v, x), at(R, v, x)];
      return Number.isFinite(a) && Number.isFinite(b) && holds(rel0, a - b);
    };
    const inside = membership();
    const samples = Array.from({ length: 400 }, (_, i) => -20 + i * 0.1003 + 0.0007);
    const bad = samples.filter((x) => Math.abs(at(D, v, x)) > 1e-6 && test(x) !== inside(x));
    return { steps: notes.steps, answer: answer === "\\varnothing" ? "אין פתרון" : rounded(answer), verified: !bad.length, note: points.some((p) => p.approx) ? "חלק מהנקודות מקורבות." : undefined, points: [...points], holds: inside };
  }
  function membership() {
    const p = l && r ? trim(polySum([l, r.map((c) => -c)])) : null;
    if (!p || degree(p) > 1) return fits;
    return (x: number) => {
      if (degree(p) < 1) return holds(rel0, p[0] ?? 0);
      const y = x + p[0] / p[1];
      return holds(rel, Math.abs(y) < 1e-9 * (1 + Math.abs(x)) ? 0 : y);
    };
  }
}

/** Several inequalities that have to be true together: a < f(x) < b, or the rows of a system. */
export interface Part { L: Expr; rel: Relation; R: Expr }
export function solveTogether(list: readonly Part[], v: string, chain: boolean): Solved {
  const notes = new Notes();
  const write = (p: Part) => `${tex(p.L)}${p.rel}${tex(p.R)}`;
  const [one, two] = list;
  notes.say(chain ? "אי־השוויון הכפול" : "כל אי־השוויונות צריכים להתקיים יחד", chain ? `${tex(one.L)}${one.rel}${tex(one.R)}${two.rel}${tex(two.R)}` : `\\begin{cases} ${list.map(write).join(" \\\\ ")} \\end{cases}`);

  // numbers on both sides of something linear: the same is done to all three
  const line = chain ? toPoly(one.R, v) : null;
  const ends = chain ? [toPoly(one.L, v), toPoly(two.R, v)] : [];
  if (line && degree(line) === 1 && ends.every((e) => e && degree(e) < 1)) {
    const [b, a] = line;
    let [lo, hi] = ends.map((e) => e![0] ?? 0);
    let [r1, r2] = [one.rel, two.rel];
    const row = (mid: string) => `${tex(ratio(lo, 1))}${r1}${mid}${r2}${tex(ratio(hi, 1))}`;
    if (b) {
      [lo, hi] = [lo - b, hi - b];
      notes.say(b > 0 ? `מחסרים $${tex(ratio(b, 1))}$ מכל שלושת האגפים` : `מוסיפים $${tex(ratio(-b, 1))}$ לכל שלושת האגפים`, row(writePoly([0, a], v)));
    }
    if (a !== 1) {
      [lo, hi] = [lo / a, hi / a];
      if (a < 0) [r1, r2] = [flip[r1], flip[r2]];
      notes.say(a < 0 ? `מחלקים ב-$${tex(ratio(a, 1))}$. המספר שלילי, ולכן שני הסימנים מתהפכים` : `מחלקים ב-$${tex(ratio(a, 1))}$`, row(v));
    }
    if (r1 === ">" || r1 === "\\ge ") {
      [lo, hi, r1, r2] = [hi, lo, flip[r2], flip[r1]];
      notes.say("כותבים מהקטן לגדול", row(v));
    }
  }
  const quick = notes.steps.length > 1;
  const solved = list.map((p, i) => {
    const s = solveInequality(p.L, p.rel, p.R, v);
    if (!quick) {
      notes.tell(`**אי־השוויון ה${ORDINALS[i] ?? `-${i + 1}`}:** $${write(p)}$`);
      s.steps.slice(1).forEach((x) => notes.steps.push(x));
    }
    return s;
  });
  const points = sortRoots(solved.flatMap((s) => s.points));
  const holdsAll = (x: number) => solved.every((s) => s.holds(x));
  const answer = writeSet(points, holdsAll, v);
  const none = answer === "\\varnothing";
  if (none) notes.tell(quick ? "**אין פתרון.**" : "אין מספר שמקיים את כולם, ולכן **אין פתרון**.");
  else if (quick) notes.say("התשובה", rounded(answer));
  else notes.aside("החיתוך: מה שמקיים את כולם יחד", rounded(answer));
  return { steps: notes.steps, answer: none ? "אין פתרון" : rounded(answer), verified: solved.every((s) => s.verified), note: solved.find((s) => s.note)?.note };
}
const ORDINALS = ["ראשון", "שני", "שלישי", "רביעי"];
const gcdOf = (a: number, b: number): number => (b ? gcdOf(b, a % b) : Math.abs(a));

/** Everything on one fraction, over the least common denominator. */
function join(D: Expr, v: string): { n: Poly; d: Poly } {
  const list = termsOf(D).map((t) => toRational(t, v)!);
  const d = list.map(([, q]) => q).filter((q) => degree(q) > 0).reduce<Poly>((m, q) => polyLcm(m, q), [1]);
  const n = trim(polySum(list.map(([p, q]) => polyMul(p, polyDivide(d, q).quotient))));
  return { n, d };
}
