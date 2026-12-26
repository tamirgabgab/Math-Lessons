import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { useFormula } from "../../analysis/ui/useFormula";
import { num } from "../../investigate/expr";
import { StepList } from "../../linalg/ui/parts";
import { ToolPanel } from "../../ui/ToolPanel";
import { readExercise, solveExercise, TITLES, type Exercise } from "../read";

const r = String.raw;
const EXAMPLES: [string, string][] = [
  ["ריבועית", "x^2-5x+6=0"],
  ["שברים", r`\frac{1}{x-1}+\frac{2}{x+1}=1`],
  ["מעריכית", r`4^x-5\cdot 2^x+4=0`],
  ["לוגריתמית", r`\log_2(x)+\log_2(x-2)=3`],
  ["עם שורש", r`\sqrt{x+3}=x-3`],
  ["טריגונומטרית", r`2\cos^2x+3\sin x=0`],
  ["עם תחום", r`\sin 2x=\cos x,\ 0\le x\le 2\pi`],
  ["אי־שוויון", r`\frac{x-1}{x+2}\ge 0`],
  ["מערכת", r`\begin{cases} x+y=5 \\ xy=6 \end{cases}`],
  ["גבול", r`\lim_{x\to 3}\frac{\sqrt{x+1}-2}{x-3}`],
  ["נגזרת", r`f(x)=x^2e^{-x}`],
];
type Task = "derivative" | "zeros" | "limit";

/** A plain function can be differentiated, set equal to zero, or taken to a limit. */
function asked(e: Exercise, task: Task, point: string): Exercise {
  if (e.kind !== "function" || e.asked || task === "derivative") return e;
  if (task === "zeros") return { kind: "equation", L: e.f, R: num(0), v: e.v };
  const to = point.trim().replace(/∞/g, r`\infty `);
  if (!to) throw new Error("חסר לאן המשתנה שואף");
  const limit = readExercise(`\\lim_{${e.v}\\to ${to}} ${e.v}`);
  return limit.kind === "limit" ? { ...limit, f: e.f } : e;
}

export function StepsPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("steps.exercise", "x^2-5x+6=0", selected, readExercise);
  const [task, setTask] = useKept<Task>("steps.task", "derivative");
  const [point, setPoint] = useKept("steps.point", "0");
  const [hopital, setHopital] = useKept("steps.hopital", false);
  const { value, error } = useMemo(() => attempt(() => {
    const read = readExercise(latex);
    const exercise = asked(read, task, point);
    // the button is offered only where the other way really uses the rule
    const other = exercise.kind === "limit" ? solveExercise(exercise, true) : null;
    const short = solveExercise(exercise);
    const offer = !!other?.usedRule && other.steps.some((s, i) => s.latex !== short.steps[i]?.latex);
    return { plain: read.kind === "function" && !read.asked, kind: exercise.kind, offer, short, other };
  }), [latex, task, point]);
  const shown = value && (hopital && value.offer ? value.other! : value.short);
  return (
    <ToolPanel title="פתרון בצעדים" onClose={onClose}>
      {field("התרגיל", EXAMPLES)}
      {/\\(sin|cos|tan|cot)/.test(latex) && latex.includes("=") && <p className="tool-hint">התשובות ברדיאנים. תחום כותבים אחרי פסיק: <bdi dir="ltr">0≤x≤2π</bdi>.</p>}
      {value?.plain || (error && task === "limit") ? (
        <Choice label="מה עושים עם הפונקציה" value={task} onChange={setTask} options={[["derivative", "גוזרים"], ["zeros", "מתי היא אפס"], ["limit", "גבול"]]} />
      ) : null}
      {(value?.plain || error) && task === "limit" && <Field label="לאן המשתנה שואף (גם ∞, או 0^+)" value={point} onChange={setPoint} width={210} />}
      {error && <Problem text={error} />}
      {value && shown && (
        <>
          {!shown.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          {value.offer && <Choice label="הדרך" value={hopital ? "rule" : "short"} onChange={(x) => setHopital(x === "rule")} options={[["short", "הדרך הקצרה"], ["rule", "פתור בלופיטל"]]} />}
          <StepList title={`${TITLES[value.kind]}: הפתרון`} steps={shown.steps} board={board} explained />
          {shown.note && <p className="tool-hint">{shown.note}</p>}
        </>
      )}
    </ToolPanel>
  );
}
