import { joinLetter, tidy } from "../analysis/factors";
import { hasVariable, termsOf, total } from "../analysis/poly";
import { lettersIn } from "../calc/read";
import { bin, derive, evaluate, num, substitute, type Expr } from "../investigate/expr";
import { GENERAL, lastEqual, lastOf } from "../substitute/last";
import { tex } from "./common";
import { derivativeOf, same, tidyDerivative } from "./derivative";
import { arrow, bodyOf, sizeOf, undecided, whereOf, type LimitInput, type Where } from "./limit";
import { envsFor } from "./letterLimit";
import { tidy as tidyLetters } from "./masks";
import { readExercise } from "./read";

/** L'Hôpital's rule as one step on the board: only 0/0 and ∞/∞ of a quotient that is written as one. Pure. */

type Size = ReturnType<typeof sizeOf>;
/** The numerator and the denominator as they are written, also in 2·a/b and −a/b. */
function quotientOf(f: Expr): [Expr, Expr] | null {
  if (f.t === "neg") { const q = quotientOf(f.a); return q && [{ t: "neg", a: q[0] }, q[1]]; }
  if (f.t !== "bin") return null;
  if (f.op === "/") return [f.a, f.b];
  if (f.op !== "*") return null;
  const [p, q] = [quotientOf(f.a), quotientOf(f.b)];
  return p || q ? [bin("*", p?.[0] ?? f.a, q?.[0] ?? f.b), bin("*", p?.[1] ?? num(1), q?.[1] ?? num(1))] : null;
}
const infinite = (s: Size) => typeof s === "number" && !Number.isFinite(s);
const named = (s: Size) => (s === null ? "ערך שלא הצלחתי לקבוע" : s === "none" ? "אין לו גבול" : infinite(s) ? (s as number > 0 ? "∞" : "−∞") : Math.abs((s as number) - Math.round(s as number)) < 1e-9 ? String(Math.round(s as number)).replace("-", "−") : (s as number).toFixed(3).replace("-", "−"));

/** What to say when there is no quotient. */
function noQuotient(f: Expr, size: (e: Expr) => Size): string {
  if (f.t === "bin" && f.op === "*") {
    const [a, b] = [size(f.a), size(f.b)];
    if ((a === 0 && infinite(b)) || (b === 0 && infinite(a))) return "זו צורה של 0·∞, וכלל לופיטל עובד רק על מנה. קודם מעבירים גורם אחד למכנה, למשל x·ln x הופך ל-ln x חלקי 1/x, ואז לוחצים שוב.";
  }
  if (f.t === "bin" && /[+-]/.test(f.op)) {
    const [a, b] = [size(f.a), size(f.b)];
    if (infinite(a) && infinite(b) && (f.op === "-") === (a === b)) return "זו צורה של ∞−∞, וכלל לופיטל עובד רק על מנה. קודם כותבים במכנה משותף או כופלים בצמוד, ואז לוחצים שוב.";
  }
  if (f.t === "bin" && f.op === "^" && hasVariable(f.b)) return "זו חזקה שהמשתנה מופיע במעריך שלה, וכלל לופיטל עובד רק על מנה. קודם כותבים אותה כ-e בחזקת ln, ומחשבים את הגבול של המעריך.";
  return "הביטוי שבתוך הגבול הוא לא מנה, וכלל לופיטל עובד רק על מנה של 0/0 או ∞/∞.";
}

/** x + sin x over x: far away it goes up and down forever. The exact engine doesn't decide this one. */
function waves(e: Expr, w: Where): boolean {
  if (Number.isFinite(w.n)) return false;
  const y = Array.from({ length: 60 }, (_, i) => evaluate(e, { [w.v]: Math.sign(w.n) * (5000 + 0.7 * i) }));
  const turns = y.slice(2).filter((v, i) => (v - y[i + 1]) * (y[i + 1] - y[i]) < 0).length;
  return turns > 5 && Math.max(...y) - Math.min(...y) > 0.05 * (1 + Math.abs(y[0]));
}

/** Whether a line ends with a limit. */
export const holdsLimit = (latex: string) => { const last = lastOf(latex, "\\lim"); return !!last && !GENERAL.test(last.own); };

/** "=[0/0]=lim f'/g'", the line that goes under the limit. Throws the reason when the rule doesn't fit. */
export function hopitalOf(latex: string): string {
  const last = lastOf(latex, "\\lim");
  if (!last) throw new Error("לא מצאתי כאן גבול.");
  if (GENERAL.test(last.own)) throw new Error("יש כאן פונקציה כללית כמו $f(x)$, ואי אפשר לדעת לאן היא שואפת.");
  let input: LimitInput;
  try {
    const read = readExercise(last.own);
    if (read.kind !== "limit") throw new Error();
    input = read;
  } catch {
    throw new Error("לא הצלחתי לקרוא את הגבול. הוא צריך להיות בסוף השורה, בלי סימן שווה אחריו.");
  }
  const letters = lettersIn(input.f).concat(typeof input.to === "number" ? [] : lettersIn(input.to)).filter((l, i, all) => l !== input.v && all.indexOf(l) === i);
  // with letters, the form has to be the same for different values of them
  const cases = envsFor(letters).slice(0, letters.length ? 3 : 1).map((env) => {
    const put = (e: Expr) => letters.reduce((x, l) => substitute(x, l, num(env[l])), e);
    const w: Where = whereOf({ ...input, to: typeof input.to === "number" ? input.to : put(input.to) });
    // each side by itself: tan x goes to ∞ on one side of π/2 and to −∞ on the other
    const sides = (w.side || !Number.isFinite(w.n) ? [w.side] : [1, -1] as const).map((side) => ({ ...w, side }));
    return { size: (e: Expr) => sizeOf(put(e), w), near: (e: Expr) => sides.map((side) => sizeOf(put(e), side)), waves: (e: Expr) => waves(put(e), w), same: (a: Expr, b: Expr) => same(put(a), put(b), input.v) };
  });
  const q = quotientOf(input.f);
  if (!q) throw new Error(noQuotient(input.f, (e) => cases[0].near(e)[0]));
  const forms = cases.flatMap(({ near }) => { const [a, b] = q.map(near); return a.map((x, i): [Size, Size] => [x, b[i]]); });
  if (!forms.every(([a, b]) => undecided(a, b) && (a === 0) === (forms[0][0] === 0))) {
    if (forms.flat().includes(null)) throw new Error("לא הצלחתי לקבוע לאן שואפים המונה והמכנה. אם הביטוי מוגדר רק מצד אחד של הנקודה, כותבים גבול חד-צדדי, למשל $x\\to 0^+$.");
    const [n, d] = q.map(cases[0].size);
    const why = `המונה ${n === "none" ? "" : "שואף ל-"}${named(n)} והמכנה ${d === "none" ? "" : "שואף ל-"}${named(d)}. זה לא 0/0 ולא ∞/∞, ולכן כלל לופיטל לא מתאים כאן.`;
    const simple = typeof n === "number" && typeof d === "number" && Number.isFinite(n) && Number.isFinite(d) && d !== 0;
    throw new Error(why + (simple ? " פשוט מציבים." : d === 0 && typeof n === "number" ? " בודקים את הסימן של המכנה מכל צד." : ""));
  }
  const [a, b] = q.map((e) => {
    if (!letters.length) return tidyDerivative(derivativeOf(e, input.v), input.v);
    // `derivativeOf` takes every letter for the variable
    const raw = derive(e, input.v);
    return [() => total(termsOf(tidy(raw, input.v)).map((t) => joinLetter(t, input.v))), () => tidyLetters(raw, input.v)]
      .flatMap((make) => { try { const d = make(); return cases.every((c) => c.same(d, raw)) ? [d] : []; } catch { return []; } })
      .sort((x, y) => tex(x).length - tex(y).length)[0] ?? raw;
  });
  if (!hasVariable(b) && Math.abs(evaluate(b, {})) < 1e-14) throw new Error("הנגזרת של המכנה היא 0, ולכן כלל לופיטל לא מתאים כאן.");
  const next = bin("/", a, b);
  if (cases.some(({ near, waves }) => near(next).some((s) => s === "none" || (s === null && waves(next))))) throw new Error("זו אמנם צורה מתאימה, אבל למנה של הנגזרות אין גבול, ולכן הכלל לא אומר כאן כלום. צריך דרך אחרת, למשל לחלק בחזקה הגבוהה.");
  const kept = last.head.slice(lastEqual(last.head) + 1).trim();
  const w = whereOf(input);
  return `=${kept}\\left[\\frac{${forms[0][0] === 0 ? "0}{0" : "\\infty}{\\infty"}}\\right]=${kept}${arrow(letters.length && typeof input.to !== "number" ? { ...w, n: 0, side: input.side } : w)}${bodyOf({ t: "bin", op: "/", a, b })}`;
}
