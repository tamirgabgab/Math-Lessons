import { reductionSteps, type Step } from "../linalg/answers";
import { Q, toNumber, type Rat } from "../linalg/field";
import { gridTex, kernelOf, matrixTex, reduceAll, transpose, vectorTex } from "../linalg/matrix";
import { gcd, NoWay } from "../steps/common";
import { classesOf, isLine, isStationary, nameTex, powerOf, setTex, sign, stationaryOf, step, sum, type Chain, type Class } from "./chain";

/** The worked answers about a chain that is given by its matrix. */
export interface Answer { question: string; steps: Step[]; verified: boolean; note?: string }

export const chainTex = (c: Chain) => `P=${matrixTex(c.F, c.P)}`;
/** The matrix, and which row belongs to which state when the states have names. */
const given = (c: Chain) => (c.names.every((n, i) => n === String(i + 1)) ? `$${chainTex(c)}$` : `$${chainTex(c)}$, לפי סדר המצבים ${c.names.join(", ")}`);
const times = (c: Chain, a: Rat, b: Rat) => `${c.F.tex(a)}\\cdot ${c.F.tex(b)}`;
const pi = (c: Chain, i: number) => `\\pi_{${nameTex(c.names[i])}}`;
const entry = (c: Chain, i: number, j: number, power = "") => `p_{${nameTex(c.names[i])}${/^\w$/.test(c.names[i]) && /^\w$/.test(c.names[j]) ? "" : ","}${nameTex(c.names[j])}}${power}`;
const same = (a: Rat, b: Rat) => a.n === b.n && a.d === b.d;
const count = (n: number) => {
  if (!Number.isInteger(n) || n < 1 || n > 200) throw new NoWay("מספר הצעדים הוא מספר שלם מ-1 עד 200");
  return n;
};
/** A second calculation, with ordinary numbers and one step at a time. */
const walked = (c: Chain, v: readonly Rat[], n: number) => {
  const P = c.P.map((r) => r.map(toNumber));
  let x = v.map(toNumber);
  for (let k = 0; k < n; k++) x = P.map((_, j) => x.reduce((s, a, i) => s + a * P[i][j], 0));
  return x;
};
const near = (a: readonly Rat[], b: readonly number[]) => a.every((x, i) => Math.abs(toNumber(x) - b[i]) < 1e-9);

/** The distribution after n steps: π⁽ⁿ⁾ = π⁽⁰⁾Pⁿ. */
export function afterSteps(c: Chain, start: readonly Rat[], n: number): Answer {
  count(n);
  if (start.length !== c.P.length) throw new NoWay(`ההתפלגות ההתחלתית צריכה ${c.P.length} מספרים, אחד לכל מצב`);
  const { F } = c;
  const steps: Step[] = [{ why: "ההתפלגות בזמן n היא וקטור שורה, וכל צעד הוא כפל ב-P מימין", latex: "\\pi^{(n)}=\\pi^{(n-1)}P=\\pi^{(0)}P^n" }];
  let v = [...start];
  for (let k = 1; k <= n; k++) {
    const next = step(v, c.P);
    const [a, b] = [v, next];
    if (k === 1) {
      steps.push({ why: "הצעד הראשון", latex: `\\pi^{(1)}=${vectorTex(F, a)}${matrixTex(F, c.P)}` });
      steps.push({ why: `למשל הרכיב הראשון: כל הדרכים להגיע ל-$${nameTex(c.names[0])}$`, latex: `${pi(c, 0)}^{(1)}=${a.map((x, i) => times(c, x, c.P[i][0])).join("+")}${sign(c, [b[0]])}${F.tex(b[0])}` });
    }
    if (k <= 5 || k === n) {
      if (k === n && n > 6) steps.push({ text: "ממשיכים באותה דרך עד לצעד האחרון." });
      steps.push({ why: k === n && n > 6 ? `אחרי $${n}$ צעדים` : k === 1 ? "ביחד" : "עוד כפל ב-$P$", latex: `\\pi^{(${k})}=\\pi^{(${k - 1})}P${sign(c, b)}${vectorTex(F, b)}` });
    }
    v = next;
  }
  const one = start.findIndex((x) => same(x, Q.one));
  return {
    question: `לשרשרת מרקוב יש מטריצת מעברים ${given(c)}. ${one >= 0 ? `בזמן $0$ היא במצב $${nameTex(c.names[one])}$` : `ההתפלגות בזמן $0$ היא $\\pi^{(0)}=${vectorTex(F, start)}$`}. מצאו את ההתפלגות אחרי ${n === 1 ? "צעד אחד" : `$${n}$ צעדים`}.`,
    steps,
    verified: near(v, walked(c, start, n)) && same(sum(v), Q.one),
  };
}

/** p_ij⁽ⁿ⁾, the probability of being in j n steps after i. */
export function transition(c: Chain, i: number, j: number, n: number): Answer & { value: Rat } {
  count(n);
  const { F } = c;
  const steps: Step[] = [{ why: "משוואת צ׳פמן וקולמוגורוב: מעבר ב-n צעדים הוא האיבר המתאים של Pⁿ", latex: `P(X_{m+${n}}=${nameTex(c.names[j])}\\mid X_m=${nameTex(c.names[i])})=\\left(P^{${n}}\\right)_{${nameTex(c.names[i])},${nameTex(c.names[j])}}` }];
  // by squaring, the way it's done on a board
  const parts: number[] = [];
  let [k, M] = [1, c.P];
  const known = new Map([[1, c.P]]);
  while (2 * k <= n) {
    M = powerOf(c.P, 2 * k);
    if (k === 1) steps.push({ why: "כופלים שורה בעמודה. למשל האיבר הראשון", latex: `\\left(P^2\\right)_{${nameTex(c.names[0])},${nameTex(c.names[0])}}=${c.P[0].map((x, m) => times(c, x, c.P[m][0])).join("+")}${sign(c, [M[0][0]])}${F.tex(M[0][0])}` });
    k *= 2;
    known.set(k, M);
    steps.push({ why: k === 2 ? "וכך כל המטריצה" : "מעלים בריבוע", latex: `P^{${k}}=${k === 2 ? "P\\cdot P" : `\\left(P^{${k / 2}}\\right)^2`}${sign(c, M.flat())}${matrixTex(F, M)}` });
  }
  for (let b = k, left = n; b >= 1; b /= 2) if (left >= b) { parts.push(b); left -= b; }
  const all = powerOf(c.P, n);
  if (parts.length > 1) steps.push({ why: "מרכיבים את החזקה מהמטריצות שכבר חישבנו", latex: `P^{${n}}=${parts.map((x) => (x === 1 ? "P" : `P^{${x}}`)).join("\\cdot ")}${sign(c, all.flat())}${matrixTex(F, all)}` });
  const value = all[i][j];
  steps.push({ why: "האיבר בשורה של המצב הראשון ובעמודה של השני", latex: `${entry(c, i, j, `^{(${n})}`)}${sign(c, [value])}${F.tex(value)}` });
  const start = c.P.map((_, m) => (m === i ? Q.one : Q.zero));
  return {
    question: `לשרשרת מרקוב יש מטריצת מעברים ${given(c)}. מה ההסתברות לעבור מ-$${nameTex(c.names[i])}$ ל-$${nameTex(c.names[j])}$ ${n === 1 ? "בצעד אחד" : `ב-$${n}$ צעדים`} בדיוק?`,
    steps, value, verified: near(all[i], walked(c, start, n)),
  };
}

/** P(X₀ = a, X₁ = b, …) */
export function pathChance(c: Chain, start: readonly Rat[] | null, path: readonly number[]): Answer & { value: Rat } {
  if (path.length < 2) throw new NoWay("מסלול הוא לפחות שני מצבים, למשל 1, 2, 2");
  if (path.length > 9) throw new NoWay("הכלי מתאים למסלול של עד שמונה צעדים");
  const { F } = c;
  const moves = path.slice(1).map((b, k): [number, number] => [path[k], b]);
  const list = [...(start ? [start[path[0]]] : []), ...moves.map(([a, b]) => c.P[a][b])];
  const value = list.reduce(Q.mul, Q.one);
  const at = (k: number) => `X_{${k}}=${nameTex(c.names[path[k]])}`;
  const event = path.map((_, k) => (start || k ? at(k) : "")).filter(Boolean).join(",\\ ");
  const left = start ? `P(${event})` : `P(${event}\\mid ${at(0)})`;
  return {
    question: `לשרשרת מרקוב יש מטריצת מעברים ${given(c)}${start ? `, וההתפלגות בזמן $0$ היא $\\pi^{(0)}=${vectorTex(F, start)}$` : ""}. חשבו את ההסתברות למסלול ${path.map((i) => c.names[i]).join(", ")}${start ? "" : `, אם ידוע שמתחילים ב-$${nameTex(c.names[path[0]])}$`}.`,
    steps: [
      { why: "תכונת מרקוב: כל מעבר תלוי רק במצב הנוכחי, ולכן כופלים את הסתברויות המעבר לאורך המסלול", latex: `\\begin{aligned}&${left}\\\\&=${[...(start ? [`${pi(c, path[0])}^{(0)}`] : []), ...moves.map(([a, b]) => entry(c, a, b))].join("\\cdot ")}\\end{aligned}` },
      { why: "מציבים מהמטריצה", latex: `=${list.map((x) => F.tex(x)).join("\\cdot ")}${sign(c, [value])}${F.tex(value)}` },
      ...(value.n ? [] : [{ text: "יש במסלול מעבר שההסתברות שלו $0$, ולכן המסלול בלתי אפשרי." }]),
    ],
    value,
    verified: Math.abs(toNumber(value) - list.map(toNumber).reduce((a, b) => a * b, 1)) < 1e-12,
  };
}

// ---------- the stationary distribution ----------

export const WAYS = { system: "מערכת משוואות", balance: "איזון מפורט" };
export type Way = keyof typeof WAYS;

/** What the stationary distribution says about the long run. */
function longRun(c: Chain, k: Class, v: readonly Rat[], whole: boolean): Step[] {
  const out: Step[] = [];
  if (k.period === 1) {
    out.push({ text: `${whole ? "השרשרת אי-פריקה ולא מחזורית" : "יש מחלקה סגורה אחת, והיא לא מחזורית"}, ולכן $\\pi$ היא גם **ההתפלגות הגבולית**: $\\lim_{n\\to\\infty}p_{ij}^{(n)}=\\pi_j$, ולא משנה איפה מתחילים.` });
  } else {
    out.push({ text: `המחזור הוא $${k.period}$, ולכן $P^n$ **לא מתכנסת**. $\\pi_j$ היא עדיין החלק היחסי של הזמן שהשרשרת נמצאת ב-$j$ בטווח הארוך.` });
  }
  if (whole) out.push({ why: "הזמן הממוצע בין ביקור לביקור באותו מצב", latex: `${c.P.map((_, i) => `\\frac{1}{${pi(c, i)}}=${Q.tex(Q.inv(v[i]))}`).join(",\\quad ")}` });
  return out;
}

export function stationary(c: Chain, way: Way = "system"): Answer & { pi: Rat[] | null } {
  const { F, P } = c;
  const n = P.length;
  const question = `מצאו התפלגות סטציונרית לשרשרת מרקוב עם מטריצת המעברים ${given(c)}.`;
  const classes = classesOf(P);
  const closed = classes.filter((k) => !k.exit);
  const steps: Step[] = [];
  if (closed.length > 1) {
    steps.push({ text: `יש יותר ממחלקה סגורה אחת: $${closed.map((k) => setTex(c, k.states)).join(",\\ ")}$. לכל אחת יש התפלגות סטציונרית משלה, ולכן ההתפלגות הסטציונרית **לא יחידה**.` });
    const list = closed.map((k) => stationaryOf(P, k.states));
    list.forEach((v, i) => steps.push({ why: `פותרים $\\pi P=\\pi$ רק על $${setTex(c, closed[i].states)}$`, latex: `\\pi^{${"\\prime".repeat(i + 1)}}${sign(c, v)}${vectorTex(F, v)}` }));
    const names = ["\\alpha", "\\beta", "\\gamma", "\\delta", "\\varepsilon"].slice(0, list.length);
    steps.push({ why: "כל התפלגות סטציונרית היא ממוצע משוקלל שלהן", latex: `\\pi=${names.map((a, i) => `${a}\\,\\pi^{${"\\prime".repeat(i + 1)}}`).join("+")},\\quad ${names.join("+")}=1,\\quad ${names.join(",")}\\ge 0` });
    steps.push({ text: "ההתפלגות אחרי הרבה צעדים תלויה כאן במצב ההתחלתי." });
    return { question, steps, verified: list.every((v) => isStationary(P, v)), pi: null };
  }
  const k = closed[0];
  const v = stationaryOf(P, k.states);
  const whole = k.states.length === n;
  if (way === "balance") {
    if (!isLine(P)) throw new NoWay("איזון מפורט מתאים כאן רק כשעוברים בין מצבים שכנים, כלומר כשהמספרים הם רק באלכסון ולידו. אפשר לבחור במערכת משוואות");
    if (!whole) throw new NoWay("באיזון מפורט צריך שאפשר יהיה לעבור בין כל שני שכנים בשני הכיוונים. אפשר לבחור במערכת משוואות");
    steps.push({ why: "עוברים רק בין שכנים, ולכן מה שזורם ימינה שווה למה שזורם שמאלה", latex: "\\pi_i\\,p_{i,i+1}=\\pi_{i+1}\\,p_{i+1,i}" });
    const r = [Q.one];
    for (let i = 0; i + 1 < n; i++) {
      const [a, b] = [P[i][i + 1], P[i + 1][i]];
      r.push(Q.mul(r[i], Q.mul(a, Q.inv(b))));
      steps.push({ why: i ? "ובאותה דרך הלאה" : "מתחילים מהמצב הראשון", latex: `${pi(c, i)}\\cdot ${F.tex(a)}=${pi(c, i + 1)}\\cdot ${F.tex(b)}\\ \\Rightarrow\\ ${pi(c, i + 1)}=${multiple(c, r[i + 1], pi(c, 0))}` });
    }
    normalize(c, steps, r, 0);
  } else {
    steps.push({ why: "מחפשים וקטור שורה שלא משתנה בצעד אחד, ושהסכום שלו 1", latex: `\\pi P=\\pi,\\qquad ${P.map((_, i) => pi(c, i)).join("+")}=1` });
    const side = (j: number) => P.map((r, i) => ({ x: r[j], i })).filter(({ x }) => x.n).map(({ x, i }) => multiple(c, x, pi(c, i))).join("+") || "0";
    steps.push({ why: "כותבים משוואה לכל מצב. המקדמים הם העמודה שלו ב-P", latex: `\\begin{cases}${P.map((_, j) => `${side(j)}=${pi(c, j)}`).join("\\\\")}\\end{cases}` });
    steps.push({ text: "סכום המשוואות הוא זהות, ולכן אחת מהן מיותרת. במקומה באה המשוואה שהסכום הוא $1$." });
    const A = transpose(P).map((r, i) => r.map((x, j) => (i === j ? Q.add(x, Q.neg(Q.one)) : x)));
    const base = kernelOf(Q, A)[0];
    const free = base.findIndex((x, i) => same(x, Q.one) && base.slice(i + 1).every((y) => !y.n));
    if (n === 2) {
      const [a, b] = [P[0][1], P[1][0]];
      steps.push({ why: "מהמשוואה הראשונה", latex: `${F.tex(a)}\\,${pi(c, 0)}=${F.tex(b)}\\,${pi(c, 1)}` });
    } else {
      steps.push({ why: "מעבירים אגף: $\\left(P^{T}-I\\right)\\pi^{T}=\\underline 0$, ומדרגים", latex: matrixTex(F, A) });
      steps.push(...reductionSteps(F, reduceAll(Q, A, "canonical"), []));
    }
    steps.push({ why: `מביעים הכול לפי $${pi(c, free)}$`, latex: base.flatMap((x, i) => (i === free ? [] : [`${pi(c, i)}=${multiple(c, x, pi(c, free))}`])).join(",\\quad ") });
    normalize(c, steps, base, free);
  }
  steps.push({ why: "ההתפלגות הסטציונרית", latex: `\\pi${sign(c, v)}${vectorTex(F, v)}` });
  if (!whole) steps.push({ text: `המצבים $${setTex(c, c.P.map((_, i) => i).filter((i) => !k.states.includes(i)))}$ חולפים, ולכן ההסתברות שלהם היא $0$.` });
  steps.push(...longRun(c, k, v, whole));
  // the average of many steps goes to π also in a periodic chain
  return { question, steps, verified: isStationary(P, v) && averages(c, v), pi: v };
}
const multiple = (c: Chain, x: Rat, name: string) => (!x.n ? "0" : same(x, Q.one) ? name : `${c.F.tex(x)}\\,${name}`);
function normalize(c: Chain, steps: Step[], r: readonly Rat[], base: number): void {
  const all = sum(r);
  const list = r.filter((x) => x.n);
  steps.push({ why: "הסכום הוא 1", latex: `${pi(c, base)}\\left(${list.map((x) => c.F.tex(x)).join("+")}\\right)=1\\ \\Rightarrow\\ ${pi(c, base)}${sign(c, [Q.inv(all)])}${c.F.tex(Q.inv(all))}` });
}
function averages(c: Chain, v: readonly Rat[]): boolean {
  const P = c.P.map((r) => r.map(toNumber));
  // (I + P)/2 has the same stationary distribution, and is never periodic
  let M = P.map((r, i) => r.map((x, j) => (x + Number(i === j)) / 2));
  for (let k = 0; k < 40; k++) {
    M = M.map((r) => M.map((_, j) => r.reduce((s, x, m) => s + x * M[m][j], 0)));
    // without this the rounding errors double on every round
    M = M.map((r) => { const all = r.reduce((a, b) => a + b, 0); return r.map((x) => x / all); });
  }
  return M.every((r) => r.every((x, j) => Math.abs(x - toNumber(v[j])) < 1e-6));
}

// ---------- the classes ----------

const listed = (ns: readonly number[]) => ns.join(",\\,");
export function classify(c: Chain): Answer & { classes: Class[] } {
  const { P } = c;
  const classes = classesOf(P);
  const all = P.map((_, i) => i);
  const steps: Step[] = [{ why: "רושמים לאן אפשר לעבור בצעד אחד מכל מצב", latex: gridTex(all.map((i) => [`${nameTex(c.names[i])}\\to`, all.filter((j) => P[i][j].n).map((j) => nameTex(c.names[j])).join(",\\,")])).replace(/\\left\(|\\right\)/g, "").replace("{cc}", "{rl}") }];
  steps.push({ why: "שני מצבים באותה מחלקה אם אפשר להגיע מכל אחד לשני, גם בכמה צעדים. המחלקות", latex: classes.map((k) => setTex(c, k.states)).join(",\\quad ") });
  steps.push({ text: classes.length === 1 ? "יש מחלקה אחת, ולכן השרשרת **אי-פריקה**, וכל המצבים בה **נשנים**." : "יש יותר ממחלקה אחת, ולכן השרשרת **פריקה**. בודקים מאילו מחלקות אפשר לצאת." });
  if (classes.length > 1) for (const k of classes) {
    const s = `$${setTex(c, k.states)}$`;
    if (k.exit) steps.push({ text: `${s}: מ-$${nameTex(c.names[k.exit[0]])}$ אפשר לעבור ל-$${nameTex(c.names[k.exit[1]])}$ ואי אפשר לחזור. המחלקה **פתוחה**, והמצבים בה **חולפים**.` });
    else if (k.states.length === 1) steps.push({ text: `${s}: אי אפשר לצאת ממנו. זה **מצב סופג**, והוא נשנה.` });
    else steps.push({ text: `${s}: אי אפשר לצאת ממנה. המחלקה **סגורה**, והמצבים בה **נשנים**.` });
  }
  for (const k of classes) {
    const i = nameTex(c.names[k.states[0]]);
    const where = classes.length > 1 ? `ב-$${setTex(c, k.states)}$: ` : "";
    const loop = k.states.find((a) => P[a][a].n);
    if (!k.period) steps.push({ text: `${where}אי אפשר לחזור ל-$${i}$, ולכן המחזור לא מוגדר.` });
    else if (loop !== undefined) { if (classes.length === 1 || k.states.length > 1) steps.push({ text: `${where}$${entry(c, loop, loop)}>0$, כלומר אפשר להישאר במקום, ולכן המחזור הוא $1$.` }); }
    else steps.push({ why: `${where}חוזרים ל-$${i}$ במספרי הצעדים האלה, והמחזור הוא המחלק המשותף הגדול ביותר`, latex: `d(${i})=\\gcd\\{${listed(k.returns.slice(0, 4))},\\ldots\\}=${k.period}` });
  }
  const single = classes.length === 1;
  const closed = classes.filter((k) => !k.exit);
  steps.push({ text: single && classes[0].period === 1
    ? "**סיכום:** השרשרת אי-פריקה ולא מחזורית (ארגודית). יש התפלגות סטציונרית אחת, והיא גם הגבול של $P^n$."
    : single
      ? `**סיכום:** השרשרת אי-פריקה, עם מחזור $${classes[0].period}$. יש התפלגות סטציונרית אחת, אבל $P^n$ לא מתכנסת.`
      : closed.length === 1
        ? "**סיכום:** השרשרת פריקה, עם מחלקה סגורה אחת. בסוף השרשרת נכנסת אליה ונשארת בה, ולכן ההתפלגות הסטציונרית יחידה."
        : `**סיכום:** השרשרת פריקה, עם $${closed.length}$ מחלקות סגורות. ההתפלגות הסטציונרית לא יחידה, והסוף תלוי במצב ההתחלתי.` });
  // the period again, from the lengths of the ways back
  return { question: `מיינו את המצבים של שרשרת מרקוב עם מטריצת המעברים ${given(c)}: מחלקות, מצבים נשנים וחולפים ומחזור.`, steps, classes, verified: classes.every((k) => k.returns.reduce(gcd, 0) === k.period) };
}
