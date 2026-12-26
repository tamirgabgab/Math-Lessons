import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import type { GraphSeed } from "../../graph/seed";
import { INK } from "../../sim/svg";
import { toLatex } from "../../investigate/expr";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { OtherWay } from "../../ways/ui/OtherWay";
import { readProblem, split } from "../base";
import { alongPath, continuity, differentiable, limitAt } from "../solve";

const r = String.raw;
type Task = "limit" | "path" | "continuity" | "differentiable";
const TASKS: [Task, string][] = [["limit", "האם יש גבול, וכמה הוא"], ["path", "גבול לאורך מסלול"], ["continuity", "רציפות"], ["differentiable", "דיפרנציאביליות"]];
/** Name, question, f, the point, the value there, the path. */
const EXAMPLES: [string, Task, string, string, string, string][] = [
  ["תלוי בכיוון", "limit", r`\frac{xy}{x^2+y^2}`, "(0,0)", "", ""],
  ["ישרים לא מספיקים", "limit", r`\frac{x^2y}{x^4+y^2}`, "(0,0)", "", ""],
  ["סנדוויץ' וקוטביות", "limit", r`\frac{x^2y}{x^2+y^2}`, "(0,0)", "", ""],
  ["הצבה", "limit", r`\frac{\sin(x^2+y^2)}{x^2+y^2}`, "(0,0)", "", ""],
  ["נקודה אחרת", "limit", r`\frac{(x-1)^2(y-2)}{(x-1)^2+(y-2)^2}`, "(1,2)", "", ""],
  ["לאורך פרבולה", "path", r`\frac{x^2y}{x^4+y^2}`, "(0,0)", "", "y=x^2"],
  ["רציפות עם פרמטר", "continuity", r`\frac{1-\cos(xy)}{x^2y^2}`, "(0,0)", "A", ""],
  ["דיפרנציאבילית", "differentiable", r`\frac{x^2y^2}{x^2+y^2}`, "(0,0)", "0", ""],
  ["לא דיפרנציאבילית", "differentiable", r`\frac{x^2y}{x^2+y^2}`, "(0,0)", "0", ""],
];

export function ApproachPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field, setLatex] = useFormula("approach.f", EXAMPLES[0][2], selected, (l) => { readProblem(l, "(0,0)", ""); });
  const [task, setTask] = useKept<Task>("approach.task", "limit");
  const [point, setPoint] = useKept("approach.point", "(0,0)");
  const [value, setValue] = useKept("approach.value", "0", selected ? "" : undefined);
  const [path, setPath] = useKept("approach.path", "y=mx");

  const read = useMemo(() => attempt(() => readProblem(latex, point, task === "limit" || task === "path" ? "" : value)), [latex, point, value, task]);
  // the point and the value may already stand in the equation
  const typed = useMemo(() => attempt(() => split(latex)).value, [latex]);
  const answer = useMemo(() => attempt(() => {
    const p = read.value;
    if (!p) return null;
    return task === "limit" ? limitAt(p) : task === "path" ? alongPath(p, path) : task === "continuity" ? continuity(p) : differentiable(p);
  }), [read, task, path]);
  const a = answer.value;
  const p = read.value;
  const error = read.error ?? answer.error;
  const seed = useMemo<GraphSeed | null>(() => (p ? { expressions: [{ latex: `z=${toLatex(p.f)}`, color: INK.blue }] } : null), [p]);

  return (
    <ToolPanel title="גבול ורציפות בשני משתנים" onClose={onClose}>
      <Pick label="השאלה" value={task} onChange={setTask} options={TASKS} />
      {field("הפונקציה f(x, y)")}
      <div className="tool-row">
        {!typed?.point && <Field label="הנקודה" value={point} onChange={setPoint} width={90} />}
        {(task === "continuity" || task === "differentiable") && typed?.value === undefined && <Field label="הערך של f בנקודה" value={value} onChange={setValue} width={130} hint={task === "continuity" ? "מספר, אות שמחפשים, או ריק" : "ריק אם הנוסחה מוגדרת שם"} />}
        {task === "path" && <Field label="המסלול" value={path} onChange={setPath} width={130} hint="למשל y=mx או x=y^2" />}
      </div>
      <Examples list={EXAMPLES} use={(t, f, at, v, way) => { setTask(t); setLatex(f); setPoint(at); setValue(v); if (way) setPath(way); }} />
      {error && <Problem text={error} />}
      {a && <Solution answer={a} board={board} />}
      {a && <OtherWay ways={a.ways} board={board} />}
      {p && (
        <div className="tool-row">
          <button className="btn small" onClick={() => board.simulation("paths", { f: split(latex).f, at: split(latex).point ?? point })}>הדמיה: מסלולים אל הנקודה</button>
          {seed && <GraphButton board={board} seed={seed} slot="approach" app="3d">גרף תלת-ממדי</GraphButton>}
        </div>
      )}
    </ToolPanel>
  );
}
