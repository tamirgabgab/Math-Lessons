import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { useFormula } from "../../analysis/ui/useFormula";
import { num, variable } from "../../investigate/expr";
import { useFourUnits } from "../../profiles/scope";
import { StepList } from "../../linalg/ui/parts";
import { ToolPanel } from "../../ui/ToolPanel";
import { exerciseWays } from "../../ways/algebra";
import { OtherWay } from "../../ways/ui/OtherWay";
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
  ["גבול משתנה באינטגרל", r`F(x)=\int_0^{x^2}e^{t^2}\,dt`],
];
type Task = "derivative" | "zeros" | "limit" | "simplify" | "isolate";
interface Options { task: Task; point: string; letter: string; both: boolean; positive: boolean }

/** A plain function can be differentiated, set equal to zero, or taken to a limit. */
function asked(e: Exercise, { task, point, letter, both, positive }: Options): Exercise {
  if (e.kind === "formula") return { ...e, v: e.all.includes(letter) ? letter : e.v, both };
  if (e.kind === "simplify") return { ...e, positive };
  if (e.kind !== "function" || e.asked || task === "derivative") return e;
  if (task === "simplify") return { kind: "simplify", f: e.f, positive };
  // f(x) = 2x + 3 has no letter to isolate from
  if (task === "isolate") return e.name === "y" ? { kind: "formula", L: variable("y"), R: e.f, v: e.v, all: [e.v], both } : e;
  if (task === "zeros") return { kind: "equation", L: e.f, R: num(0), v: e.v };
  const to = point.trim().replace(/∞/g, r`\infty `);
  if (!to) throw new Error("חסר לאן המשתנה שואף");
  const limit = readExercise(`\\lim_{${e.v}\\to ${to}} ${e.v}`);
  return limit.kind === "limit" ? { ...limit, f: e.f } : e;
}

export function StepsPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("steps.exercise", "x^2-5x+6=0", selected, readExercise);
  const four = useFourUnits();
  const [task, setTask] = useKept<Task>("steps.task", "derivative");
  const [point, setPoint] = useKept("steps.point", "0");
  // the letter belongs to this formula, so it isn't kept
  const [letter, setLetter] = useState("");
  const [both, setBoth] = useKept("steps.both", false);
  const [positive, setPositive] = useKept("steps.positive", false);
  const { value, error } = useMemo(() => attempt(() => {
    const read = readExercise(latex);
    const exercise = asked(read, { task, point, letter, both, positive });
    const shown = solveExercise(exercise);
    return { read, exercise, shown, ways: exerciseWays(exercise, shown) };
  }), [latex, task, point, letter, both, positive]);
  // the choices stay when the solution fails, so that it's possible to choose something else
  const read = useMemo(() => value?.read ?? attempt(() => readExercise(latex)).value, [value, latex]);
  const shown = value?.shown;
  const plain = read?.kind === "function" && !read.asked ? read : null;
  const squared = !!shown && "squared" in shown && shown.squared === true;
  const signs = !!shown && "signs" in shown && shown.signs === true;
  return (
    <ToolPanel title={four ? "משוואות ונגזרות בצעדים" : "משוואות, גבולות ונגזרות בצעדים"} onClose={onClose}>
      {field("התרגיל", four ? EXAMPLES.filter(([name]) => name !== "גבול") : EXAMPLES)}
      {plain && (
        <Choice label="מה עושים" value={task} onChange={setTask} options={[["derivative", "גוזרים"], ["simplify", "מפשטים"], ["zeros", "מתי זה אפס"], ...(plain.name === "y" ? [["isolate", `מבודדים את ${plain.v}`] as const] : []), ...(four ? [] : [["limit", "גבול"] as const])]} />
      )}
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
