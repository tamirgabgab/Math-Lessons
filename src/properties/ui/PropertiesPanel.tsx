import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { MathInput } from "../../math/MathInput";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { readGiven } from "../base";
import { compose, injective, inverse, parity, period, range } from "../tasks";

const r = String.raw;
type Task = "range" | "injective" | "inverse" | "compose" | "parity" | "period";
const TASKS: [Task, string][] = [["range", "תמונה (טווח)"], ["injective", "חד־חד־ערכיות"], ["inverse", "פונקציה הפוכה"], ["compose", "הרכבה"], ["parity", "זוגית או אי־זוגית"], ["period", "מחזוריות"]];
/** Name, question, f, domain, g. */
const EXAMPLES: [string, Task, string, string, string][] = [
  ["תמונה", "range", r`f(x)=\frac{x}{x^2+1}`, "", ""],
  ["תמונה בתחום", "range", "f(x)=x^2-4x+1", "-1<x≤5", ""],
  ["הפוכה של שבר", "inverse", r`f(x)=\frac{2x+1}{x-3}`, "", ""],
  ["הפוכה בתחום", "inverse", "f(x)=x^2-4x+1", "x≤2", ""],
  ["הפוכה עם e", "inverse", r`f(x)=\frac{e^x-e^{-x}}{2}`, "", ""],
  ["הרכבה", "compose", r`f(x)=\sqrt{x}`, "", "g(x)=1-x^2"],
  ["זוגיות", "parity", r`f(x)=x\sin x`, "", ""],
  ["מחזור משותף", "period", r`f(x)=\sin(2x)+\sin(3x)`, "", ""],
];

export function PropertiesPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field, setLatex] = useFormula("properties.f", EXAMPLES[2][2], selected, (l) => { readGiven(l); });
  const [task, setTask] = useKept<Task>("properties.task", "inverse");
  const [domain, setDomain] = useKept("properties.domain", "", selected ? "" : undefined);
  const [inner, setInner] = useKept("properties.g", "g(x)=1-x^2");
  const [point, setPoint] = useKept("properties.point", "");

  const read = useMemo(() => attempt(() => readGiven(latex, task === "compose" ? "" : domain)), [latex, domain, task]);
  const answer = useMemo(() => attempt(() => {
    const g = read.value;
    if (!g) return null;
    switch (task) {
      case "range": return range(g);
      case "injective": return injective(g);
      case "inverse": return inverse(g);
      case "compose": return compose(g, readGiven(inner, "", "הפונקציה השנייה"), point);
      case "parity": return parity(g);
      case "period": return period(g);
    }
  }), [read, task, inner, point]);
  const a = answer.value;
  const error = read.error ?? answer.error;
  const smaller = a?.smaller ?? [];

  return (
    <ToolPanel
      title="תכונות של פונקציה"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!a} onClick={() => a && board.diagram(a.sketch)}>הוסף את הסקיצה</button>
          {a && <GraphButton board={board} seed={a.seed} slot="properties">הוסף גרף</GraphButton>}
        </>
      }
    >
      <Pick label="השאלה" value={task} onChange={setTask} options={TASKS} />
      {field(task === "compose" ? "הפונקציה הראשונה" : "הפונקציה")}
      {task === "compose" ? (
        <>
          <div className="field">
            <span>הפונקציה השנייה</span>
            <MathInput label="הפונקציה השנייה" value={inner} onChange={setInner} />
          </div>
          <Field label="מספר לדוגמה (לא חובה)" value={point} onChange={setPoint} hint="למשל 2 או 1/2" />
        </>
      ) : task !== "period" && <Field label="תחום (לא חובה)" value={domain} onChange={setDomain} dir="auto" hint="למשל x≥2 או 0≤x≤π. אפשר גם x>=2" />}
      <Examples list={EXAMPLES} use={(t, f, d, g) => { setTask(t); setLatex(f); setDomain(d); if (g) setInner(g); }} />
      {error && <Problem text={error} />}
      {a && <Solution answer={a} board={board} />}
      {smaller.length > 0 && (
        <div className="tool-row">
          <span className="muted small">לצמצם את התחום:</span>
          {smaller.map((s) => <button key={s} type="button" className="chip-btn" onClick={() => { setTask("inverse"); setDomain(s); }}><bdi dir="ltr">{s}</bdi></button>)}
        </div>
      )}
      {a && task === "compose" && (
        <button className="btn small self-start" onClick={() => board.simulation("compose", { f: latex, g: inner, x: 1, left: -4, right: 4 })}>הוסף הדמיה: עוקבים אחרי x</button>
      )}
      {a && <Covered title="הסקיצה" skeletons={a.sketch} />}
    </ToolPanel>
  );
}
