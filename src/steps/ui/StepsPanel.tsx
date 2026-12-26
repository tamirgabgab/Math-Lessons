import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { useFormula } from "../../analysis/ui/useFormula";
import { num, parseExpr, variable, type Expr } from "../../investigate/expr";
import { useFourUnits } from "../../profiles/scope";
import { StepList } from "../../linalg/ui/parts";
import { ToolPanel } from "../../ui/ToolPanel";
import { exerciseWays } from "../../ways/algebra";
import { OtherWay } from "../../ways/ui/OtherWay";
import { binomialOf } from "../binomial";
import { canDivide, canSplit, type Layout } from "../division";
import type { Form } from "../definition";
import { namesOf } from "../formula";
import { need } from "../../draw/nice";
import { latexToGgb } from "../../solve/latexToGgb";
import { readExercise, solveExercise, TITLES, type Exercise } from "../read";

const r = String.raw;
const EXAMPLES: [string, string][] = [
  ["ריבועית", "x^2-5x+6=0"],
  ["שברים", r`\frac{1}{x-1}+\frac{2}{x+1}=1`],
  ["מעריכית", r`4^x-5\cdot 2^x+4=0`],
  ["לוגריתמית", r`\log_2(x)+\log_2(x-2)=3`],
  ["עם שורש", r`\sqrt{x+3}=x-3`],
  ["אי־שוויון", r`\frac{x-1}{x+2}\ge 0`],
  ["אי־שוויון כפול", r`-3<2x+1\le 7`],
  ["מערכת", r`\begin{cases} x+y=5 \\ xy=6 \end{cases}`],
  ["גבול", r`\lim_{x\to 3}\frac{\sqrt{x+1}-2}{x-3}`],
  ["נגזרת", r`f(x)=x^2e^{-x}`],
  ["פישוט עם שורשים", r`\sqrt{50}-\sqrt{8}+\frac{6}{\sqrt{2}}`],
  ["פישוט חזקות", r`\frac{(a^2b)^3}{a^4b}`],
  ["בידוד מנוסחה", r`V=\frac{1}{3}\pi r^2h`],
  ["משוואה עם עצרת", r`\frac{(n+1)!}{(n-1)!}=30`],
  ["משוואה עם בינום", r`\binom{n}{2}=\binom{n}{3}`],
  ["גבול עם אותיות", r`\lim_{x\to a}\frac{x^3-a^3}{x-a}`],
  ["חילוק פולינומים", r`(x^3-2x^2-5x+6):(x-3)`],
  ["שברים חלקיים", r`\frac{5x+1}{(x-1)(x+2)}`],
  ["הבינום של ניוטון", r`(1+2x)^5`],
  ["ערך מדויק", r`\sin 15^{\circ}`],
  ["פונקציות הפוכות", r`\tan\left(\arcsin\frac{3}{5}\right)`],
  ["סכום של arctan", r`\arctan 2+\arctan 3`],
  ["משוואה עם arcsin", r`\arcsin x=\arccos x`],
  ["גבול משתנה באינטגרל", r`F(x)=\int_0^{x^2}e^{t^2}\,dt`],
];
type Task = "derivative" | "definition" | "division" | "fractions" | "zeros" | "limit" | "simplify" | "isolate" | "binomial";
type How = "expand" | "power" | "place";
const BINOMIALS: [string, string, How, string][] = [
  ["פיתוח מלא", "(2x-1)^5", "expand", ""],
  ["מקדם", "(1+2x)^8", "power", "3"],
  ["איבר חופשי", r`\left(x^2+\frac{1}{x}\right)^6`, "power", "0"],
  ["עם גורם נוסף", "(2-x)(1+3x)^6", "power", "2"],
  ["שתי אותיות", "(2x-3y)^4", "expand", ""],
  ["האיבר האמצעי", r`\left(x+\frac{2}{\sqrt{x}}\right)^8`, "place", "5"],
];
interface Options { task: Task; point: string; at: string; form: Form; layout: Layout; letter: string; both: boolean; positive: boolean; how: How; power: string; place: string }

/** What the 4 unit profile doesn't have. */
const FIVE: readonly Task[] = ["definition", "division", "fractions", "limit", "binomial"];

/** A plain function can be differentiated, set equal to zero, or taken to a limit. */
function asked(e: Exercise, { task, point, at, form, layout, letter, both, positive, how, power, place }: Options): Exercise {
  if (task === "binomial" && ((e.kind === "function" && !e.asked) || e.kind === "simplify") && binomialOf(e.f)) {
    const v = e.kind === "function" ? e.v : mainLetter(e.f);
    return { kind: "binomial", f: e.f, v, asked: how === "expand" ? { how } : how === "power" ? { how, power: need(power, `החזקה של ${v}`) } : { how, place: need(place, "המקום של האיבר") } };
  }
  if (e.kind === "formula") return { ...e, v: e.all.includes(letter) ? letter : e.v, both };
  if (e.kind === "division") return { ...e, layout };
  if (e.kind === "simplify") return { ...e, positive };
  if (e.kind !== "function" || e.asked || task === "derivative") return e;
  if (task === "definition") {
    const place = at.trim();
    const x0 = place ? parseExpr(latexToGgb(place).ggb) : null;
    if (x0 && holdsLetter(x0)) throw new Error("הנקודה צריכה להיות מספר. כדי לקבל את הנגזרת בכל נקודה משאירים את השדה ריק");
    return { kind: "definition", f: e.f, v: e.v, name: e.name, at: x0, form };
  }
  if (task === "division") return canDivide(e.f, e.v) ? { kind: "division", f: e.f, v: e.v, layout } : e;
  if (task === "fractions") return canSplit(e.f, e.v) ? { kind: "fractions", f: e.f, v: e.v } : e;
  if (task === "simplify") return { kind: "simplify", f: e.f, positive };
  // f(x) = 2x + 3 has no letter to isolate from
  if (task === "isolate") return e.name === "y" ? { kind: "formula", L: variable("y"), R: e.f, v: e.v, all: [e.v], both } : e;
  if (task === "zeros") return { kind: "equation", L: e.f, R: num(0), v: e.v };
  const to = point.trim().replace(/∞/g, r`\infty `);
  if (!to) throw new Error("חסר לאן המשתנה שואף");
  const limit = readExercise(`\\lim_{${e.v}\\to ${to}} ${e.v}`);
  return limit.kind === "limit" ? { ...limit, f: e.f } : e;
}

const mainLetter = (e: Expr) => { const all = namesOf(e); return all.includes("x") ? "x" : all[0]; };
const holdsLetter = (e: Expr): boolean => e.t === "var" || (e.t === "neg" ? holdsLetter(e.a) : e.t === "bin" ? holdsLetter(e.a) || holdsLetter(e.b) : e.t === "call" && e.args.some(holdsLetter));

export function StepsPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field, setLatex] = useFormula("steps.exercise", "x^2-5x+6=0", selected, readExercise);
  const four = useFourUnits();
  const [task, setTask] = useKept<Task>("steps.task", "derivative");
  const [point, setPoint] = useKept("steps.point", "0");
  const [at, setAt] = useKept("steps.at", "");
  const [form, setForm] = useKept<Form>("steps.form", "h");
  const [layout, setLayout] = useKept<Layout>("steps.layout", "top");
  const [how, setHow] = useKept<How>("steps.how", "expand");
  const [power, setPower] = useKept("steps.power", "3");
  const [place, setPlace] = useKept("steps.place", "3");
  // the letter belongs to this formula, so it isn't kept
  const [letter, setLetter] = useState("");
  const [both, setBoth] = useKept("steps.both", false);
  const [positive, setPositive] = useKept("steps.positive", false);
  const { value, error } = useMemo(() => attempt(() => {
    const read = readExercise(latex);
    const exercise = asked(read, { task: four && FIVE.includes(task) ? "derivative" : task, point, at, form, layout, letter, both, positive, how, power, place });
    const shown = solveExercise(exercise);
    return { read, exercise, shown, ways: exerciseWays(exercise, shown) };
  }), [latex, four, task, point, at, form, layout, letter, both, positive, how, power, place]);
  // the choices stay when the solution fails, so that it's possible to choose something else
  const read = useMemo(() => value?.read ?? attempt(() => readExercise(latex)).value, [value, latex]);
  const shown = value?.shown;
  const plain = read?.kind === "function" && !read.asked ? read : null;
  const power2 = !four && (plain || read?.kind === "simplify") ? binomialOf((plain ?? read as Extract<Exercise, { kind: "simplify" }>).f) : null;
  const squared = !!shown && "squared" in shown && shown.squared === true;
  const signs = !!shown && "signs" in shown && shown.signs === true;
  return (
    <ToolPanel title={four ? "משוואות ונגזרות בצעדים" : "משוואות, גבולות ונגזרות בצעדים"} onClose={onClose}>
      {field("התרגיל", four ? EXAMPLES.filter(([name]) => !/^גבול|חילוק|חלקיים|עצרת|בינום|מדויק|הפוכות|arc/.test(name)) : EXAMPLES, (name) => { if (name === "הבינום של ניוטון") { setTask("binomial"); setHow("expand"); } })}
      {plain && (
        <Choice label="מה עושים" value={task} onChange={setTask} options={[["derivative", "גוזרים"], ...(four ? [] : [["definition", "גוזרים לפי ההגדרה"] as const]), ["simplify", "מפשטים"], ["zeros", "מתי זה אפס"], ...(plain.name === "y" ? [["isolate", `מבודדים את ${plain.v}`] as const] : []), ...(four ? [] : [["limit", "גבול"] as const]), ...(!four && canDivide(plain.f, plain.v) ? [["division", "מחלקים"] as const] : []), ...(!four && canSplit(plain.f, plain.v) ? [["fractions", "מפרקים לשברים חלקיים"] as const] : []), ...(power2 ? [["binomial", "פותחים לפי הבינום"] as const] : [])]} />
      )}
      {read?.kind === "simplify" && power2 && <Choice label="מה עושים" value={task === "binomial" ? "binomial" : "simplify"} onChange={setTask} options={[["simplify", "מפשטים"], ["binomial", "פותחים לפי הבינום"]]} />}
      {power2 && task === "binomial" && (
        <>
          <Choice label="מה מבקשים" value={how} onChange={setHow} options={[["expand", "פיתוח מלא"], ["power", "מקדם של חזקה"], ["place", "איבר לפי המקום"]]} />
          {how === "power" && <Field label={`החזקה של ${plain?.v ?? (read?.kind === "simplify" ? mainLetter(read.f) : "x")} (0: האיבר החופשי)`} value={power} onChange={setPower} width={210} />}
          {how === "place" && <Field label="המקום של האיבר" value={place} onChange={setPlace} width={210} />}
          <div className="tool-row">
            <span className="muted small">דוגמאות לבינום:</span>
            {BINOMIALS.map(([name, f, h, k]) => <button key={name} type="button" className="chip-btn" onClick={() => { setLatex(f); setHow(h); if (h === "power") setPower(k); if (h === "place") setPlace(k); }}>{name}</button>)}
          </div>
        </>
      )}
      {plain && !four && task === "definition" && <Field label={`הנגזרת בנקודה ${plain.v} = (ריק: בכל נקודה)`} value={at} onChange={setAt} width={210} />}
      {value?.exercise.kind === "definition" && value.exercise.at && <Choice label="הכתיבה" value={form} onChange={setForm} options={[["h", "h שואף ל-0"], ["x", `${value.exercise.v} שואף לנקודה`]]} />}
      {(value?.exercise.kind === "division" || read?.kind === "division") && <Choice label="איך כותבים את החילוק" value={layout} onChange={setLayout} options={[["top", "המנה למעלה"], ["side", "המנה אחרי ="]]} />}
      {read?.kind === "formula" && read.all.length > 1 && <Pick label="איזו אות מבודדים" value={read.all.includes(letter) ? letter : read.v} onChange={setLetter} options={read.all.map((x) => [x, x] as [string, string])} />}
      {(squared || (both && value?.exercise.kind === "formula")) && <Choice label="כשמוציאים שורש" value={both ? "both" : "positive"} onChange={(x) => setBoth(x === "both")} options={[["positive", "רק החיובי"], ["both", "גם השלילי (±)"]]} />}
      {signs && <Check label="כל האותיות חיוביות (בלי ערך מוחלט)" value={positive} onChange={setPositive} />}
      {plain && task === "limit" && <Field label="לאן המשתנה שואף (גם ∞, או 0^+)" value={point} onChange={setPoint} width={210} />}
      {error && <Problem text={error} />}
      {value && shown && (
        <>
          {!shown.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          <StepList title={`${TITLES[value.exercise.kind]}: הפתרון`} steps={shown.steps} board={board} explained />
          {shown.note && <p className="tool-hint">{shown.note}</p>}
          <OtherWay ways={value.ways} board={board} />
        </>
      )}
    </ToolPanel>
  );
}
