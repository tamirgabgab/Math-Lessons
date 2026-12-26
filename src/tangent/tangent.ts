import { hasVariable, termsOf, total } from "../analysis/poly";
import { simplify } from "../analysis/simplify";
import { derive, evaluate, num, substitute, toLatex, variable, bin, type Expr } from "../investigate/expr";
import { readFunction } from "../investigate/investigate";
import { flat } from "../multi/common";
import { COLORS } from "../probability/shapes";
import { at, Notes, NoWay, tex, type Solved } from "../steps/common";
import { solveDerivative, tidyDerivative } from "../steps/derivative";
import { solveEquation } from "../steps/equation";
import { solveSystem } from "../steps/system";
import type { Root } from "../steps/sets";
import { lettersOf } from "../parameter/read";
import { number, pointTex, rootAt, valueAt } from "../study/base";
import { bracket, eq, label, lineOf, picture, pointSlope, readPlain, slopeOf, tangentAt, touches, working, type Drawn, type Line } from "./common";
import type { Fun } from "../study/base";

export type TangentKind = "at" | "slope" | "outer" | "letters" | "touch" | "extremum";
export interface TangentAsk {
  kind: TangentKind;
  f: string;
  /** The point on the graph. */
  x0: string;
  slope: string;
  /** The outer point, or the point of the extremum. */
  p: string;
  q: string;
  /** The line of the tangent, without y = */
  line: string;
  normal: boolean;
}
const say = (l: Line) => `y=${tex(l.expr)}`;

export function solveTangent(ask: TangentAsk): Drawn {
  if (ask.kind === "letters" || ask.kind === "touch" || ask.kind === "extremum") return letters(ask);
  const g = readPlain(ask.f);
  const { v } = g;
  const notes = new Notes();
  const d = slopeOf(g);
  const given = `נתונה הפונקציה $\\displaystyle ${g.head}=${tex(g.f)}$.`;
  const found: { x0: Root; y0: Root; line: Line }[] = [];
  let question: string;
  let verified = true;
  let answer = "";

  const differentiate = () => {
    const s = solveDerivative(g.f, v, g.name);
    verified &&= s.verified;
    // the first line repeats the function
    notes.steps.push(...s.steps.map((x) => (g.name === "y" && x.latex ? { ...x, latex: x.latex.replace(/(y'+)\([a-z]\)/g, "$1") } : x)));
  };
  const write = (x0: Root, title = "") => {
    const { y0, line } = tangentAt(g, d, x0);
    if (title) notes.tell(title);
    const f = g.name === "y" ? "y" : g.name;
    notes.aside("נקודת ההשקה: מציבים בפונקציה", `${f}\\left(${tex(x0.expr)}\\right)=${working(g.f, v, x0, y0)}\\ \\Rightarrow\\ ${pointTex(x0, y0)}`);
    notes.aside("השיפוע: מציבים בנגזרת", `m=${f}'\\left(${tex(x0.expr)}\\right)=${working(d, v, x0, line.m)}`);
    notes.aside("משוואת ישר לפי נקודה ושיפוע", pointSlope(v, x0, y0, line.m));
    notes.aside("משוואת המשיק", say(line));
    verified &&= touches(g, x0.value, line);
    found.push({ x0, y0, line });
    return { y0, line };
  };

  if (ask.kind === "at") {
    const x0 = number(ask.x0, "נקודת ההשקה");
    question = `${given}\nמצא את משוואת המשיק לגרף בנקודה שבה $${v}=${tex(x0.expr)}$${ask.normal ? ", ואת משוואת הנורמל באותה נקודה" : ""}.`;
    differentiate();
    const { y0, line } = write(x0);
    answer = say(line);
    if (ask.normal) {
      if (Math.abs(line.m.value) < 1e-10) {
        notes.aside("הנורמל מאונך למשיק. המשיק אופקי, ולכן הנורמל אנכי", `${v}=${tex(x0.expr)}`);
        answer += `,\\quad ${v}=${tex(x0.expr)}`;
      } else {
        const m = rootAt(-1 / line.m.value);
        const n = lineOf(m, rootAt(y0.value - m.value * x0.value), v);
        notes.aside("הנורמל מאונך למשיק, ולכן מכפלת השיפועים היא $-1$", `m_{\\perp}=-\\frac{1}{${tex(line.m.expr)}}${eq(m)}`);
        notes.aside("משוואת הנורמל", `${pointSlope(v, x0, y0, m)}\\ \\Rightarrow\\ ${say(n)}`);
        answer += `,\\quad ${say(n)}`;
        verified &&= Math.abs(m.value * line.m.value + 1) < 1e-9 && Math.abs(n.at(x0.value) - y0.value) < 1e-3 * (1 + Math.abs(y0.value));
        found.push({ x0, y0, line: n });
      }
    }
  } else if (ask.kind === "slope") {
    const m = number(ask.slope, "השיפוע");
    question = `${given}\nמצא את המשיקים לגרף ששיפועם $${tex(m.expr)}$${m.value === 0 ? " (משיק אופקי)" : ""}.`;
    differentiate();
    const s = solveEquation(d, m.expr, v);
    s.steps[0] = { ...s.steps[0], why: "שיפוע המשיק הוא הנגזרת, ולכן משווים את הנגזרת לשיפוע הנתון" };
    notes.steps.push(...s.steps);
    verified &&= s.verified;
    const xs = (s.solutions ?? []).map((o) => o[v] as Root).filter((r) => g.defined(r.value));
    if (!xs.length) notes.tell("**אין משיק כזה.**");
    xs.forEach((x, i) => write(x, xs.length > 1 ? `**המשיק ה${["ראשון", "שני", "שלישי", "רביעי"][i] ?? "הבא"}, ב-$${v}=${tex(x.expr)}$:**` : ""));
    answer = found.map((x) => say(x.line)).join(",\\quad ") || "אין משיק כזה";
  } else {
    const [p, q] = [number(ask.p, "שיעור x של הנקודה"), number(ask.q, "שיעור y של הנקודה")];
    question = `${given}\nמצא את המשיקים לגרף שעוברים דרך הנקודה $${pointTex(p, q)}$.`;
    const on = g.defined(p.value) && Math.abs(g.value(p.value) - q.value) < 1e-9;
    if (on) notes.tell("הנקודה נמצאת על הגרף. לכן אחד המשיקים הוא המשיק בנקודה עצמה, אבל יכול להיות משיק נוסף שעובר דרכה.");
    else notes.tell(`הנקודה לא נמצאת על הגרף, ולכן היא **לא** נקודת ההשקה. מסמנים את נקודת ההשקה ב-$${v}=t$.`);
    differentiate();
    const t = v === "t" ? "s" : "t";
    const f = g.name === "y" ? "y" : g.name;
    notes.aside("השיפוע לפי הנגזרת שווה לשיפוע לפי שתי נקודות", `${f}'(${t})=\\frac{${f}(${t})-${bracket(q)}}{${t}-${bracket(p)}}`);
    const T = variable(t);
    const [ft, dt] = [substitute(g.f, v, T), substitute(d, v, T)];
    const less = (e: Expr, r: Root) => (Math.abs(r.value) < 1e-12 ? e : r.value < 0 && r.expr.t === "num" ? bin("+", e, num(-r.value)) : bin("-", e, r.expr));
    const s = solveEquation(bin("*", dt, less(T, p)), less(ft, q), t);
    s.steps[0] = { ...s.steps[0], why: "כופלים במכנה ומציבים" };
    notes.steps.push(...s.steps);
    verified &&= s.verified;
    const xs = (s.solutions ?? []).map((o) => o[t] as Root).filter((r) => g.defined(r.value));
    if (!xs.length) notes.tell("**אין משיק שעובר דרך הנקודה.**");
    xs.forEach((x, i) => {
      const { line } = write(x, xs.length > 1 ? `**המשיק ה${["ראשון", "שני", "שלישי", "רביעי"][i] ?? "הבא"}, $${t}=${tex(x.expr)}$:**` : "");
      verified &&= Math.abs(line.at(p.value) - q.value) < 1e-3 * (1 + Math.abs(q.value));
    });
    answer = found.map((x) => say(x.line)).join(",\\quad ") || "אין משיק כזה";
    return done([{ x: p.value, y: q.value, label: label(p, q), color: COLORS.sets[2] }]);
  }
  return done([]);

  function done(points: { x: number; y: number; label?: string; color?: string }[]): Drawn {
    return {
      question, steps: notes.steps, answer, verified,
      note: found.some((x) => x.line.m.approx || x.line.b.approx || x.x0.approx) ? "חלק מהמספרים מעוגלים, כי אין להם צורה פשוטה." : undefined,
      ...draw(g, found, points),
    };
  }
}

function draw(g: Fun, found: { x0: Root; y0: Root; line: Line }[], more: { x: number; y: number; label?: string; color?: string }[] = []) {
  const extra = found.map((x, i) => ({ latex: `y=${toLatex(x.line.expr).replace(new RegExp(`(?<![\\\\a-zA-Z])${g.v}(?![a-zA-Z])`, "g"), "x")}`, color: i % 2 ? "#388c46" : "#c74440" }));
  const seen = new Set<number>();
  return picture(g, {
    curves: [{ f: (x) => (g.defined(x) ? g.value(x) : NaN), color: COLORS.sets[0] }, ...found.map((x, i) => ({ f: x.line.at, color: COLORS.sets[1 + (i % 2)] }))],
    points: [...found.filter((x) => !seen.has(x.x0.value) && seen.add(x.x0.value)).map((x) => ({ x: x.x0.value, y: x.y0.value, label: label(x.x0, x.y0) })), ...more],
  }, extra, found.length || more.length ? turning(g, found.map((x) => x.x0.value)) : [-3, 3]);
}

/** The turns of the graph near the points, so that the drawing shows its shape and not only the tangent. */
function turning(g: Fun, near: number[]): number[] {
  const out: number[] = [];
  const [from, to] = [Math.min(...near, 0) - 3, Math.max(...near, 0) + 3];
  if (!(to - from < 14)) return out;
  const h = (to - from) / 300;
  for (let x = from + h; x < to; x += h) {
    const [a, b, c] = [g.value(x - h), g.value(x), g.value(x + h)];
    if ([a, b, c].every((y) => Math.abs(y) < 60) && g.defined(x - h) && g.defined(x + h) && (b - a) * (c - b) < 0) out.push(x);
  }
  return out.length < 5 ? out : [];
}

/** The letters in f, from a tangent or an extremum that is given. */
function letters(ask: TangentAsk): Drawn {
  const { expr: f, v, name, parameters } = readFunction(ask.f);
  const head = name === "y" ? "y" : `${name}(${v})`;
  const mark = name === "y" ? "y" : name;
  const notes = new Notes();
  const derivative = (e: Expr) => flatter(derive(e, v));
  const d = derivative(f);
  const shown = `נתונה הפונקציה $\\displaystyle ${head}=${tex(f)}$${parameters.length ? ` ($${parameters.join(", ")}$ ${parameters.length > 1 ? "פרמטרים" : "פרמטר"})` : ""}.`;
  let question: string;
  let values: Record<string, Root>[] = [];
  let verified = true;
  notes.say("הפונקציה", `${head}=${tex(f)}`);
  notes.say("גוזרים לפי הנעלם. הפרמטרים הם מספרים קבועים", `${name === "y" ? "y'" : `${name}'(${v})`}=${tex(d)}`);

  if (ask.kind === "touch") {
    const g = readFunction(ask.line.replace(/^\s*y\s*=/, "")).expr;
    const all = [...new Set([...lettersOf(f), ...lettersOf(g)])].filter((l) => l !== v);
    if (all.length !== 1) throw new NoWay(all.length ? "כאן צריך להיות פרמטר אחד, בפונקציה או בישר" : "אין כאן פרמטר");
    question = `${shown}\nהישר $y=${tex(g)}$ משיק לגרף הפונקציה. מצא את $${all[0]}$ ואת נקודת ההשקה.`;
    notes.tell("בנקודת ההשקה מתקיימים שני דברים: הגובה של הישר שווה לגובה של הגרף, והשיפוע של הישר שווה לנגזרת.");
    const slope = flatter(derive(g, v));
    const s = slope.t === "var" && slope.name === all[0] && !lettersOf(f).includes(all[0]) ? bySlope(all[0]) : solveSystem([[f, g], [d, slope]]);
    s.steps = s.steps.map((x) => (x.latex ? { ...x, latex: x.latex.replaceAll(`${v} ${v}`, `${v}\\cdot ${v}`) } : x));
    s.steps[0] = { ...s.steps[0], why: "שתי המשוואות" };
    notes.steps.push(...s.steps);
    verified = s.verified;
    values = (s.solutions ?? []) as Record<string, Root>[];
    for (const o of values) {
      const [a, x0] = [o[all[0]], o[v]];
      const [F, G] = [f, g].map((e) => substitute(e, all[0], a.expr));
      const h = 1e-5;
      const D = (e: Expr) => (at(e, v, x0.value + h) - at(e, v, x0.value - h)) / (2 * h);
      verified &&= Math.abs(at(F, v, x0.value) - at(G, v, x0.value)) < 1e-6 && Math.abs(D(F) - D(G)) < 1e-4 * (1 + Math.abs(D(G)));
      notes.aside("נקודת ההשקה", `${all[0]}=${tex(a.expr)}:\\quad \\left(${tex(x0.expr)},\\ ${tex(rootAt(at(F, v, x0.value)).expr)}\\right)`);
    }
    /** The line is y = kx + c: k is the derivative, and goes straight into the first equation. */
    function bySlope(k: string): Solved {
      const own = new Notes();
      own.say("שתי המשוואות", `\\begin{cases} ${tex(f)}=${tex(g)} \\\\ ${tex(d)}=${k} \\end{cases}`);
      const put = substitute(g, k, d);
      const forms = [flatter(tidyDerivative(put, v)), flatter(put), put].filter((e) => [0.4, 1.3, 2.2].every((x) => Math.abs(at(e, v, x) - at(put, v, x)) < 1e-8));
      const right = forms.sort((p, q) => tex(p).length - tex(q).length)[0];
      const r = solveEquation(f, right, v);
      r.steps[0] = { ...r.steps[0], why: `מציבים את $${k}$ מהמשוואה השנייה בראשונה, ומפשטים` };
      const solutions = (r.solutions ?? []).map((o) => ({ [v]: o[v] as Root, [k]: valueAt(d, v, o[v] as Root) }));
      own.steps.push(...r.steps);
      for (const o of solutions) own.aside(`מוצאים את $${k}$`, `${v}=${tex(o[v].expr)}:\\quad ${k}${eq(o[k])}`);
      return { ...r, steps: own.steps, solutions };
    }
    const answer = values.map((o) => `${all[0]}=${tex(o[all[0]].expr)}`).join("\\ \\lor\\ ") || "אין ערך מתאים";
    if (!values.length) notes.tell("**אין ערך מתאים.**");
    return finish(answer, values.length ? [f, g].map((e) => substitute(e, all[0], values[0][all[0]].expr)) : [], values[0]?.[v]);
  }

  if (!parameters.length) throw new NoWay("אין בפונקציה פרמטר. צריך אות אחת או שתיים שמחפשים, למשל f(x) = ax² + bx");
  if (parameters.length > 2) throw new NoWay("אפשר למצוא לכל היותר שני פרמטרים משני נתונים");
  const equations: [Expr, Expr][] = [];
  let line: Expr | null = null;
  const x0 = ask.kind === "extremum" ? number(ask.p, "שיעור x של נקודת הקיצון") : number(ask.x0, "נקודת ההשקה");
  const X0 = tex(x0.expr);
  if (ask.kind === "letters") {
    line = readFunction(ask.line.replace(/^\s*y\s*=/, "")).expr;
    const slope = flatter(derive(line, v));
    if (lettersOf(line).some((l) => l !== v) || hasVariable(slope)) throw new NoWay("משוואת המשיק צריכה להיות ישר עם מספרים, למשל y = 2x − 1");
    const y0 = rootAt(at(line, v, x0.value));
    question = `${shown}\nהישר $y=${tex(line)}$ משיק לגרף הפונקציה בנקודה שבה $${v}=${X0}$. מצא את $${parameters.join("$ ואת $")}$.`;
    notes.aside("נקודת ההשקה נמצאת גם על המשיק. מציבים במשוואת המשיק", `y=${tex(y0.expr)}\\ \\Rightarrow\\ \\left(${X0},\\ ${tex(y0.expr)}\\right)`);
    equations.push([flatter(substitute(f, v, x0.expr)), y0.expr], [flatter(substitute(d, v, x0.expr)), rootAt(evaluate(slope, {})).expr]);
    notes.aside("הנקודה על הגרף", `${mark}\\left(${X0}\\right)=${tex(y0.expr)}:\\quad ${tex(equations[0][0])}=${tex(equations[0][1])}`);
    notes.aside("הנגזרת בנקודה שווה לשיפוע המשיק", `${mark}'\\left(${X0}\\right)=${tex(slope)}:\\quad ${tex(equations[1][0])}=${tex(equations[1][1])}`);
  } else {
    const y0 = ask.q.trim() ? number(ask.q, "שיעור y של נקודת הקיצון") : null;
    question = `${shown}\n${y0 ? `לפונקציה יש נקודת קיצון ב-$${pointTex(x0, y0)}$` : `לפונקציה יש נקודת קיצון שבה $${v}=${X0}$`}. מצא את $${parameters.join("$ ואת $")}$.`;
    if (parameters.length > 1 && !y0) throw new NoWay("כדי למצוא שני פרמטרים צריך גם את שיעור ה-y של נקודת הקיצון");
    equations.push([flatter(substitute(d, v, x0.expr)), num(0)]);
    notes.aside("בנקודת קיצון הנגזרת מתאפסת", `${mark}'\\left(${X0}\\right)=0:\\quad ${tex(equations[0][0])}=0`);
    if (y0) {
      equations.push([flatter(substitute(f, v, x0.expr)), y0.expr]);
      notes.aside("הנקודה על הגרף", `${mark}\\left(${X0}\\right)=${tex(y0.expr)}:\\quad ${tex(equations[1][0])}=${tex(y0.expr)}`);
    }
  }
  if (parameters.length === 2) {
    const [a, b] = parameters;
    const single = equations.find((e) => new Set([...lettersOf(e[0]), ...lettersOf(e[1])]).size === 1);
    if (single) {
      const first = [...lettersOf(single[0]), ...lettersOf(single[1])][0];
      const other = first === a ? b : a;
      const s = solveEquation(single[0], single[1], first);
      s.steps[0] = { ...s.steps[0], why: `במשוואה הזו יש רק $${first}$` };
      notes.steps.push(...s.steps);
      const rest = equations.find((e) => e !== single)!;
      for (const o of s.solutions ?? []) {
        const put = rest.map((e) => substitute(e, first, o[first].expr)) as [Expr, Expr];
        const t = solveEquation(put[0], put[1], other);
        t.steps[0] = { ...t.steps[0], why: `מציבים $${first}=${tex(o[first].expr)}$ במשוואה האחרת` };
        notes.steps.push(...t.steps);
        values.push(...(t.solutions ?? []).map((u) => ({ [first]: o[first], [other]: u[other] }) as Record<string, Root>));
      }
    } else {
      const s = solveSystem(equations);
      notes.steps.push(...s.steps);
      values = (s.solutions ?? []) as Record<string, Root>[];
    }
  } else {
    const usable = equations.find((e) => lettersOf(e[0]).length) ?? equations[0];
    const s = solveEquation(usable[0], usable[1], parameters[0]);
    s.steps[0] = { ...s.steps[0], why: `מוצאים את $${parameters[0]}$` };
    notes.steps.push(...s.steps);
    values = (s.solutions ?? []) as Record<string, Root>[];
    for (const other of equations.filter((e) => e !== usable)) {
      values = values.filter((o) => {
        const [p, q] = other.map((e) => at(e, parameters[0], o[parameters[0]].value));
        const fine = Math.abs(p - q) < 1e-7 * (1 + Math.abs(q));
        notes.aside(fine ? "בודקים שגם התנאי השני מתקיים" : "התנאי השני לא מתקיים, ולכן הערך נפסל", `${parameters[0]}=${tex(o[parameters[0]].expr)}:\\quad ${tex(rootAt(p).expr)}${fine ? "=" : "\\ne "}${tex(rootAt(q).expr)}`);
        return fine;
      });
    }
  }
  const put = (o: Record<string, Root>) => parameters.reduce((e, p) => substitute(e, p, o[p].expr), f);
  if (ask.kind === "extremum") {
    // the derivative is zero, and it has to change its sign too
    values = values.filter((o) => {
      const F = put(o);
      const h = 1e-3;
      const [l, m, r] = [-h, 0, h].map((k) => at(F, v, x0.value + k));
      const kind = m > l && m > r ? "מקסימום" : m < l && m < r ? "מינימום" : null;
      notes.tell(kind ? `בודקים את הסוג: הנגזרת מחליפה סימן ב-$${v}=${X0}$, וזו נקודת **${kind}**.` : `הנגזרת לא מחליפה סימן ב-$${v}=${X0}$, ולכן זו לא נקודת קיצון והערך נפסל.`);
      return kind !== null;
    });
  }
  for (const o of values) {
    const F = put(o);
    const h = 1e-5;
    const slope = (at(F, v, x0.value + h) - at(F, v, x0.value - h)) / (2 * h);
    verified &&= line ? Math.abs(at(F, v, x0.value) - at(line, v, x0.value)) < 1e-6 && Math.abs(slope - at(derive(line, v), v, 0)) < 1e-4 * (1 + Math.abs(slope)) : Math.abs(slope) < 1e-4;
    notes.aside("הפונקציה", `${head}=${tex(flatter(F))}`);
  }
  const answer = values.map((o) => parameters.map((p) => `${p}=${tex(o[p].expr)}`).join(",\\ ")).join("\\ \\lor\\ ") || "אין ערך מתאים";
  if (values.length) notes.aside("התשובה", answer);
  else notes.tell("**אין ערך מתאים.**");
  return finish(answer, values.length ? [put(values[0]), ...(line ? [line] : [])] : [], x0);

  function finish(answer: string, both: Expr[], touch?: Root): Drawn {
    const base = { question, steps: notes.steps, answer, verified };
    if (!both.length || !touch) return { ...base, sketch: [], seed: { expressions: [] } };
    const g = { ...readPlain(`${head}=${toLatex(both[0])}`), v };
    const y0 = rootAt(g.value(touch.value));
    const found = both[1] ? [{ x0: touch, y0, line: lineOf(rootAt(at(derive(both[1], v), v, 0)), rootAt(at(both[1], v, 0)), v) }] : [];
    return { ...base, ...draw(g, found, found.length ? [] : [{ x: touch.value, y: y0.value, label: label(touch, y0) }]) };
  }
}
/** Tidied, when it can be. The letters stay as they are. */
function flatter(e: Expr): Expr {
  const forms = [() => flat(simplify(e, {})), () => flat(e)];
  for (const make of forms) {
    try {
      const t = make();
      if (fits(t, e)) return lastNumber(t);
    } catch {
      // the next form
    }
  }
  return e;
}
/** 2a + b + 3 and not 3 + 2a + b. */
function lastNumber(e: Expr): Expr {
  const ts = termsOf(e);
  const plain = ts.filter((t) => !hasVariable(t));
  return plain.length && plain.length < ts.length ? total([...ts.filter(hasVariable), ...plain]) : e;
}
function fits(t: Expr, e: Expr): boolean {
  const env = (k: number) => Object.fromEntries(lettersOf(e).map((l, i) => [l, 0.7 + 0.37 * i * k + 0.21 * k]));
  return tex(t).length <= tex(e).length + 6 && [1, 2, 3].every((k) => Math.abs(evaluate(t, env(k)) - evaluate(e, env(k))) < 1e-8 * (1 + Math.abs(evaluate(e, env(k)))));
}
