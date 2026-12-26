import { NoWay } from "../steps/common";
import { Angles, hasWave, lettersOf, letterTex, near, readRelation, splitRange, trigTex, unitOf, type Range, type Unit } from "./angles";
import { conditions, Solver, type Family, type TrigSolved } from "./solve";

const r = String.raw;
interface Piece { lo: number; hi: number; loIn: boolean; hiIn: boolean }

/** Where a trigonometric expression is above or below another: the equation first, then the sign on each part of one period. */
export function solveTrigInequality(latex: string, chosen: Unit = "deg", range: ((unit: Unit) => Range) | null = null): TrigSolved {
  const unit = unitOf(latex, chosen);
  const A = new Angles(unit);
  const { L: L0, rel, R: R0 } = readRelation(latex);
  if (rel === "=") throw new NoWay("זו משוואה ולא אי־שוויון");
  if (!hasWave(L0) && !hasWave(R0)) throw new NoWay("אין כאן פונקציה טריגונומטרית");
  const letters = [...new Set([...lettersOf(L0), ...lettersOf(R0)])];
  if (letters.length !== 1) throw new NoWay(`יש כאן כמה אותיות (${letters.map(letterTex).join(", ")}). באי־שוויון צריך להיות נעלם אחד`);
  const v = letters[0];
  const name = letterTex(v);
  const [L, R] = [A.read(L0), A.read(R0)];
  const s = new Solver(A, v);
  const { notes } = s;
  const eps = 1e-9 * A.turn;
  const inside = splitRange(latex.trim().replace(/[.,;]\s*$/, "")).range ?? range?.(unit) ?? null;
  const rangeTex = inside && `${A.tex(inside.lo)}${inside.open[0] ? "<" : r`\le `}${name}${inside.open[1] ? "<" : r`\le `}${A.tex(inside.hi)}`;
  const written0 = `${trigTex(L)}${rel}${trigTex(R)}`;
  const question = `פתור את אי־השוויון: $\\displaystyle ${written0}$${rangeTex ? ` בתחום $${rangeTex}$` : ""}`;
  notes.say("אי־השוויון", written0);

  const D = (x: number) => A.at(L, { [v]: x }) - A.at(R, { [v]: x });
  const size = (x: number) => 1 + Math.abs(A.at(L, { [v]: x })) + Math.abs(A.at(R, { [v]: x }));
  const zero = (x: number) => Math.abs(D(x)) < 1e-7 * size(x);
  const holds = (x: number) => { const d = zero(x) ? 0 : D(x); return rel === "<" ? d < 0 : rel === ">" ? d > 0 : rel === r`\le ` ? d <= 0 : d >= 0; };

  // where the expression isn't defined, the sign can change too
  const banned = [L, R].flatMap((e) => conditions(e, A)).filter((e, i, all) => all.findIndex((x) => JSON.stringify(x) === JSON.stringify(e)) === i);
  if (banned.length) notes.aside("תחום ההגדרה", banned.map((e) => `${trigTex(e)}\\ne 0`).join(",\\ "));
  const allowed = (x: number) => banned.every((e) => Math.abs(A.at(e, { [v]: x })) > 1e-9);
  const holes: Family[] = banned.flatMap((e) => {
    const quiet = new Solver(A, v);
    const found = quiet.solve(e, { t: "num", v: 0 });
    return found === "all" ? [] : found;
  });

  notes.say("קודם פותרים את המשוואה: שם הסימן יכול להתחלף", `${trigTex(L)}=${trigTex(R)}`);
  const found = s.solve(L, R);
  if (found === "all") throw new NoWay("שני האגפים שווים לכל זווית");
  if (found.length) notes.say("הפתרון הכללי, לכל $k$ שלם", s.families(found));
  if (holes.length) notes.aside("כאן הביטוי לא מוגדר, וגם כאן הסימן יכול להתחלף", s.families(holes));

  const samples = Array.from({ length: 41 }, (_, i) => ((i + 0.37) * A.turn) / 23.7);
  const repeats = (T: number) => samples.every((x) => { const [a, b] = [D(x), D(x + T)]; return !Number.isFinite(a) || !Number.isFinite(b) || Math.abs(a - b) < 1e-7 * (size(x) + size(x + T)); });
  const period = [1 / 12, 1 / 8, 1 / 6, 1 / 5, 1 / 4, 1 / 3, 1 / 2, 1, 3 / 2, 2, 3, 4, 5, 6, 8, 10, 12].map((k) => k * A.turn).find(repeats);
  if (!period && !inside) throw new NoWay("לא מצאתי מחזור לביטוי. אפשר לפתור בתחום סופי");

  const all = [...found, ...holes];
  const pointsIn = (lo: number, hi: number) => {
    const xs = all.flatMap((f) => {
      const out: number[] = [];
      for (let k = Math.ceil((lo - eps - f.at) / f.every); f.at + k * f.every <= hi + eps && out.length < 200; k++) out.push(f.at + k * f.every);
      return out;
    });
    return xs.sort((a, b) => a - b).filter((x, i) => !i || x - xs[i - 1] > eps);
  };

  let lo: number, hi: number;
  if (inside) [lo, hi] = [inside.lo, inside.hi];
  else {
    // one period that starts where the sign changes, so no part of the answer is cut
    const some = pointsIn(-period! / 2, period! / 2);
    lo = some[0] ?? 0;
    // a part of the answer that starts before zero is written around it: −30° < x < 30°
    const first = some.find((x, i) => holds((x + (some[i + 1] ?? some[0] + period!)) / 2) && !(i > 0 && holds((x + some[i - 1]) / 2)));
    if (first !== undefined) lo = first;
    hi = lo + period!;
  }
  const inner = pointsIn(lo, hi).filter((x) => x > lo + eps && x < hi - eps);
  if (inner.length > 40) throw new NoWay("יש בתחום הזה יותר מדי נקודות. צריך לבחור תחום קטן יותר");
  const cuts = [lo, ...inner, hi];
  const gaps = cuts.slice(1).map((x, i) => (x + cuts[i]) / 2);

  const mark = (x: number) => (!allowed(x) || !Number.isFinite(D(x)) ? r`\times` : zero(x) ? "0" : D(x) > 0 ? "+" : "-");
  const top = cuts.flatMap((x, i) => [A.tex(x), ...(i < gaps.length ? [r`\quad\quad`] : [])]);
  const row = cuts.flatMap((x, i) => [mark(x), ...(i < gaps.length ? [mark(gaps[i])] : [])]);
  const right = trigTex(R);
  const head = near(A.at(R, { [v]: 0.3 * A.turn })) && !hasWave(R) ? trigTex(L) : `${trigTex(L)}${/^-[^+-]*$/.test(right) ? `+${right.slice(1)}` : /[+-]/.test(right) ? `-\\left(${right}\\right)` : `-${right}`}`;
  const steady = !all.length;
  if (steady) notes.aside("הביטוי מוגדר ורציף לכל זווית והוא לא מתאפס, ולכן הסימן שלו קבוע. מספיק להציב זווית אחת", `${name}=${A.tex(0)}:\\quad ${head}${D(0) > 0 ? ">" : "<"}0`);
  if (!inside && !steady) notes.aside(`הביטוי חוזר על עצמו כל $${A.tex(period!)}$, ולכן מספיק לבדוק מחזור אחד`, `${A.tex(lo)}\\le ${name}\\le ${A.tex(hi)}`);
  if (!steady) notes.aside("טבלת סימנים: מציבים זווית מכל חלק", r`\begin{array}{|c|${"c|".repeat(top.length)}} \hline ${[name, ...top].join(" & ")} \\ \hline ${[head, ...row].join(" & ")} \\ \hline \end{array}`);

  const okAt = (i: number) => {
    const x = cuts[i];
    if (inside && ((i === 0 && inside.open[0]) || (i === cuts.length - 1 && inside.open[1]))) return false;
    return allowed(x) && Number.isFinite(D(x)) && holds(x);
  };
  const pieces: Piece[] = [];
  const alone: number[] = [];
  gaps.forEach((m, i) => {
    if (!holds(m)) return;
    const last = pieces[pieces.length - 1];
    if (last && last.hi === cuts[i] && last.hiIn) Object.assign(last, { hi: cuts[i + 1], hiIn: okAt(i + 1) });
    else pieces.push({ lo: cuts[i], hi: cuts[i + 1], loIn: okAt(i), hiIn: okAt(i + 1) });
  });
  cuts.forEach((x, i) => {
    if (!inside && i === cuts.length - 1) return;
    if (okAt(i) && !pieces.some((p) => x >= p.lo - eps && x <= p.hi + eps)) alone.push(x);
  });
  const turn = inside ? "" : `+${A.tex(period!)}k`;
  const end = (x: number) => (inside ? A.tex(x) : near(x) ? `${A.tex(period!)}k` : `${A.tex(x)}${turn}`);
  const whole = !inside && pieces.length === 1 && near(pieces[0].hi - pieces[0].lo, period!);
  const set = [
    ...(whole
      ? [pieces[0].loIn && pieces[0].hiIn ? `${name}\\in\\mathbb{R}` : `${name}\\ne ${end(pieces[0].lo)}`]
      : pieces.map((p) => `${end(p.lo)}${p.loIn ? r`\le ` : "<"}${name}${p.hiIn ? r`\le ` : "<"}${end(p.hi)}`)),
    ...alone.map((x) => `${name}=${end(x)}`),
  ].join(r`\ \lor\ `);
  const answer = set || "אין פתרון";
  if (set) notes.aside(inside ? `התשובה בתחום $${rangeTex}$` : steady ? "אי־השוויון נכון לכל זווית" : "התשובה, לכל $k$ שלם", set);
  else notes.tell("**אין פתרון.**");

  // many angles in the range, against the inequality itself
  const inPieces = (x: number) => {
    const y = inside ? x : lo + ((((x - lo) % period!) + period!) % period!);
    return pieces.some((p) => y > p.lo && y < p.hi);
  };
  const tests = Array.from({ length: 700 }, (_, i) => (inside ? lo + ((hi - lo) * (i + 0.41)) / 700 : (i - 350 + 0.41) * 0.011 * A.turn));
  const verified = tests.filter((x) => allowed(x) && Number.isFinite(D(x)) && Math.abs(D(x)) > 1e-5 * size(x)).every((x) => holds(x) === inPieces(x));
  const approx = cuts.some((x) => !A.exact(x));
  return { steps: notes.steps, answer, verified, families: found, question, note: approx ? "חלק מהזוויות מעוגלות, כי אין להן ערך פשוט." : undefined };
}

/** For a hint beside the exercise. */
export const isInequality = (latex: string): boolean => {
  try {
    return readRelation(latex).rel !== "=";
  } catch {
    return false;
  }
};
