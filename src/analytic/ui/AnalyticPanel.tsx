import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { useFormula } from "../../analysis/ui/useFormula";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { useFourUnits, useUniversity } from "../../profiles/scope";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { ToolPanel } from "../../ui/ToolPanel";
import { readCurve, readPoint } from "../curve";
import { drawFigure } from "../figure";
import * as T from "../tasks";
import { LettersGeometry } from "./LettersGeometry";

const r = String.raw;
/** Every question: what has to be typed, and what is done with it. */
interface Task {
  id: string;
  label: string;
  points?: readonly [name: string, start: string][];
  curves?: readonly [label: string, key: "one" | "two" | "line"][];
  numbers?: readonly [label: string, start: string][];
  solve: (points: ReturnType<typeof readPoint>[], curves: ReturnType<typeof readCurve>[], numbers: number[]) => T.Answer;
}
const GROUPS: { id: string; label: string; tasks: Task[] }[] = [
  {
    id: "lines", label: "נקודות וישרים", tasks: [
      { id: "segment", label: "ישר דרך שתי נקודות", points: [["A", "(1, 2)"], ["B", "(5, -1)"]], solve: ([a, b]) => T.segment(a, b) },
      { id: "distance", label: "נקודה וישר", points: [["P", "(3, 4)"]], curves: [["הישר", "line"]], solve: ([p], [c]) => T.pointLine(p, c) },
      { id: "triangle", label: "משולש לפי קדקודים", points: [["A", "(0, 0)"], ["B", "(4, 2)"], ["C", "(1, 5)"]], solve: ([a, b, c]) => T.triangle(a, b, c) },
    ],
  },
  {
    id: "circle", label: "משוואת מעגל", tasks: [
      { id: "centre", label: "מרכז ונקודה", points: [["M", "(1, 2)"], ["P", "(4, 6)"]], solve: ([m, p]) => T.circleByCentre(m, p) },
      { id: "diameter", label: "קצות קוטר", points: [["A", "(1, 2)"], ["B", "(5, -1)"]], solve: ([a, b]) => T.circleByDiameter(a, b) },
      { id: "three", label: "שלוש נקודות", points: [["A", "(0, 0)"], ["B", "(4, 2)"], ["C", "(6, -2)"]], solve: ([a, b, c]) => T.circleByThree(a, b, c) },
    ],
  },
  {
    id: "curves", label: "עקומים", tasks: [
      { id: "study", label: "זיהוי עקום", curves: [["המשוואה", "one"]], solve: (_, [c]) => T.study(c) },
      { id: "cross", label: "חיתוך של שני עקומים", curves: [["המשוואה הראשונה", "one"], ["המשוואה השנייה", "two"]], solve: (_, [a, b]) => T.intersect(a, b) },
      { id: "tangent", label: "משיק מנקודה", curves: [["העקום", "one"]], points: [["P", "(7, 1)"]], solve: ([p], [c]) => T.tangents(c, p) },
    ],
  },
  {
    id: "locus", label: "מקום גאומטרי", tasks: [
      { id: "ratio", label: "יחס מרחקים", points: [["A", "(0, 0)"], ["B", "(6, 0)"]], numbers: [["PA:PB =", "2"], [":", "1"]], solve: ([a, b], _, [k, l]) => T.locusRatio(a, b, k, l) },
      { id: "directrix", label: "נקודה וישר", points: [["F", "(3, 0)"]], curves: [["הישר", "line"]], solve: ([f], [d]) => T.locusDirectrix(f, d) },
      { id: "sum", label: "סכום מרחקים", points: [["A", "(-4, 0)"], ["B", "(4, 0)"]], numbers: [["PA + PB =", "10"]], solve: ([a, b], _, [s]) => T.locusSum(a, b, s) },
      { id: "right", label: "זווית ישרה", points: [["A", "(-1, 0)"], ["B", "(5, 2)"]], solve: ([a, b]) => T.locusRight(a, b) },
      { id: "moving", label: "אמצע או חלוקה, כשנקודה זזה על עקום", points: [["A", "(6, 0)"]], curves: [["M זזה על", "one"]], numbers: [["AP:PM =", "1"], [":", "1"]], solve: ([a], [c], [k, l]) => T.locusMoving(a, c, k, l) },
    ],
  },
];
/** Not in the program of the school, so there it only works when it's typed. */
const DIFFERENCE: Task = { id: "difference", label: "הפרש מרחקים", points: [["A", "(-5, 0)"], ["B", "(5, 0)"]], numbers: [["|PA − PB| =", "6"]], solve: ([a, b], _, [s]) => T.locusDifference(a, b, s) };
const MORE_GROUPS = GROUPS.map((g) => (g.id === "locus" ? { ...g, tasks: g.tasks.flatMap((t) => (t.id === "sum" ? [t, DIFFERENCE] : [t])) } : g));
const FOUR_GROUPS = GROUPS.filter((g) => g.id !== "locus").map((g) => (g.id === "curves" ? { ...g, label: "ישר, מעגל ופרבולה" } : g));
const CURVES: [string, string][] = [["מעגל", "x^2+y^2=25"], ["מעגל בצורה כללית", "x^2+y^2-4x+6y-12=0"], ["פרבולה", "y^2=8x"], ["אליפסה", r`\frac{x^2}{25}+\frac{y^2}{9}=1`], ["פונקציה", "y=x^2-4x+3"]];
const FOUR_CURVES = CURVES.filter(([name]) => name !== "פרבולה" && name !== "אליפסה");
const MORE_CURVES: typeof CURVES = CURVES.flatMap((c) => (c[0] === "אליפסה" ? [c, ["היפרבולה", r`\frac{x^2}{16}-\frac{y^2}{9}=1`]] : [c]));
const LINES: [string, string][] = [["ישר", "3x-4y+2=0"], ["מפורש", "y=2x-3"], ["אנכי", "x=-3"]];

export function AnalyticPanel({ board, onClose, selected }: ToolProps) {
  const [id, setId] = useKept("analytic.task", selected ? "study" : "tangent");
  const four = useFourUnits();
  const more = useUniversity();
  const [groups, examples] = more ? [MORE_GROUPS, MORE_CURVES] : four ? [FOUR_GROUPS, FOUR_CURVES] : [GROUPS, CURVES];
  const group = groups.find((g) => g.tasks.some((t) => t.id === id)) ?? groups[0];
  const task = group.tasks.find((t) => t.id === id) ?? group.tasks[0];
  // each question remembers its own points and numbers
  const [typed, setTyped] = useKept<Record<string, string>>("analytic.typed", {});
  const [one, oneField] = useFormula("analytic.one", "x^2+y^2=25", selected, readCurve);
  const [two, twoField] = useFormula("analytic.two", "y=x+1", undefined, readCurve);
  const [straight, lineField] = useFormula("analytic.line", "x=-3", undefined, readCurve);
  const fields = { one: oneField, two: twoField, line: lineField };
  const text = { one, two, line: straight };
  const value = (key: string, start: string) => typed[`${task.id}.${key}`] ?? start;
  const set = (key: string, v: string) => setTyped({ ...typed, [`${task.id}.${key}`]: v });
  const points = (task.points ?? []).map(([name, start]) => value(name, start));
  const numbers = (task.numbers ?? []).map(([, start], i) => value(`n${i}`, start));
  const curves = (task.curves ?? []).map(([, key]) => text[key]);
  const key = JSON.stringify([points, numbers, curves]);

  const letters = !four && id === "letters";
  const { value: answer, error } = useMemo(() => attempt(() => {
    const [ps, ns, cs] = JSON.parse(key) as [string[], string[], string[]];
    const solved = task.solve(ps.map((p, i) => readPoint(p, task.points![i][0])), cs.map(readCurve), ns.map((n) => need(n, "המספר")));
    return { ...solved, drawing: drawFigure(solved.figure) };
  }), [task, key]);

  const subject = (
    <Pick
      label="הנושא"
      value={letters ? "letters" : group.id}
      onChange={(g) => setId(groups.find((x) => x.id === g)?.tasks[0].id ?? "letters")}
      options={[...groups.map((g) => [g.id, g.label] as const), ...(four ? [] : [["letters", "עם פרמטרים (עד 4)"] as const])]}
    />
  );
  if (letters) return <ToolPanel title="גאומטריה אנליטית" onClose={onClose}>{subject}<LettersGeometry board={board} /></ToolPanel>;
  return (
    <ToolPanel
      title="גאומטריה אנליטית"
      onClose={onClose}
      footer={<button className="btn primary" disabled={!answer} onClick={() => answer && board.diagram(answer.drawing)}>הוסף את הציור</button>}
    >
      {subject}
      <Choice label="השאלה" value={task.id} onChange={setId} options={group.tasks.map((t) => [t.id, t.label] as const)} />
      {task.points && (
        <div className="tool-row">
          {task.points.map(([name], i) => <Field key={`${task.id}.${name}`} label={`הנקודה ${name}`} value={points[i]} onChange={(v) => set(name, v)} width={110} />)}
        </div>
      )}
      {task.numbers && (
        <div className="tool-row">
          {task.numbers.map(([label], i) => <Field key={`${task.id}.${i}`} label={label} value={numbers[i]} onChange={(v) => set(`n${i}`, v)} width={70} />)}
        </div>
      )}
      {task.curves?.map(([label, which]) => <div key={which}>{fields[which](label, which === "line" ? LINES : which === "two" ? [...LINES, ...examples] : examples)}</div>)}
      {error && <Problem text={error} />}
      {answer && (
        <>
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={answer.question} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => board.paragraph(answer.question)}>הוסף את השאלה</button></div>
          </section>
          <Preview skeletons={answer.drawing} />
          {!answer.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={answer.steps} board={board} explained />
        </>
      )}
    </ToolPanel>
  );
}
