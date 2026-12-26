import { hasVariable } from "../analysis/poly";
import { eq, plugged, pointTex, readFun, valueAt, zerosOf } from "../study/base";
import { at, Notes, tex } from "../steps/common";
import { derivativeOf, tidyDerivative } from "../steps/derivative";
import { conditions, edges } from "../steps/equation";
import { sortRoots } from "../steps/sets";
import { working, type Way } from "./common";

/** The kind of every extremum by the sign of f'', and not by a table. */
export const extremumWays = (latex: string, range: { from: string; to: string; closed: boolean } | null): Way[] => working([() => {
  const fun = readFun(latex, range);
  const { f, v, name } = fun;
  const y = name === "y";
  const prime = (n: number) => `${name}${"'".repeat(n)}${y ? "" : `(${v})`}`;
  const d1 = tidyDerivative(derivativeOf(f, v), v);
  if (!hasVariable(d1)) return null;
  const d2 = tidyDerivative(derivativeOf(d1, v), v);
  const notes = new Notes();
  notes.aside("הנגזרת", `${prime(1)}=${tex(d1)}`);
  const zero = new Notes();
  const { roots, complete } = zerosOf(d1, fun, zero);
  const critical = sortRoots(roots.filter((r) => fun.defined(r.value) && Number.isFinite(at(d1, v, r.value))));
  if (!critical.length || !complete) return null;
  notes.aside("הנקודות החשודות: הנגזרת שווה לאפס", `${tex(d1)}=0\\ \\Rightarrow\\ ${critical.map((r) => `${v}${eq(r)}`).join(",\\ ")}`);
  notes.aside("גוזרים פעם נוספת", `${prime(2)}=${tex(d2)}`);
  let [ok, open] = [true, 0];
  const said: string[] = [];
  for (const r of critical) {
    const value = valueAt(d2, v, r);
    const w = value.value;
    if (!Number.isFinite(w)) return null;
    const arg = `${name}''\\left(${tex(r.expr)}\\right)`;
    if (Math.abs(w) < 1e-9) {
      open++;
      notes.aside("הנגזרת השנייה מתאפסת, ולכן המבחן הזה **לא נותן תשובה** וצריך טבלה", `${arg}=0`);
      continue;
    }
    const max = w < 0;
    notes.aside(max ? "הנגזרת השנייה שלילית: הפונקציה קעורה כלפי מטה, ולכן זה **מקסימום**" : "הנגזרת השנייה חיובית: הפונקציה קעורה כלפי מעלה, ולכן זה **מינימום**", `${arg}${eq(value)}${max ? "<0" : ">0"}`);
    const Y = valueAt(f, v, r);
    notes.aside("הנקודה", `${name}\\left(${tex(r.expr)}\\right)=${plugged(f, v, r)}${eq(Y)}\\ \\Rightarrow\\ ${pointTex(r, Y)}`);
    said.push(`$${pointTex(r, Y)}$ ${max ? "מקסימום" : "מינימום"}`);
    // the points beside it are lower, or higher
    const h = 1e-3 * (1 + Math.abs(r.value));
    ok &&= [r.value - h, r.value + h].filter(fun.defined).every((x) => (max ? fun.value(x) < Y.value : fun.value(x) > Y.value));
  }
  if (!said.length) return null;
  notes.tell(`**נקודות הקיצון:** ${said.join(", ")}.`);
  const kinks = (fun.trig ? [] : (edges(conditions(d1), v) ?? [])).some((r) => fun.defined(r.value));
  const missing = kinks || fun.cuts.some((c) => fun.defined(c.value));
  if (missing) notes.tell("המבחן בודק רק נקודות שבהן הנגזרת מתאפסת. **קצוות התחום** ונקודות שבהן אין נגזרת בודקים בנפרד, כמו בדרך הראשונה.");
  const long = tex(d2).length > 45;
  const compare = open
    ? "כאן הטבלה טובה יותר: יש נקודה שבה הנגזרת השנייה מתאפסת, ושם המבחן לא אומר כלום."
    : missing ? "כאן הטבלה טובה יותר: היא מטפלת גם בנקודות שהנגזרת השנייה לא בודקת."
    : long ? "כאן הטבלה קצרה יותר, כי הנגזרת השנייה ארוכה. הטבלה נותנת גם את תחומי העלייה והירידה."
    : `כאן הנגזרת השנייה קצרה יותר: ${critical.length > 1 ? "הצבה אחת לכל נקודה" : "הצבה אחת"}, בלי טבלה. אם צריך גם תחומי עלייה וירידה, הטבלה נותנת את הכול יחד.`;
  return { title: "לפי הנגזרת השנייה", steps: notes.steps, verified: ok, compare };
}]);
