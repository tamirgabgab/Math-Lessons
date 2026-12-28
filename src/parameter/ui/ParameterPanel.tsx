import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { readGiven } from "../read";
import { solveParameter, TASKS, tasksFor, type Between, type Task, type Where } from "../solve";

const r = String.raw;
const EXAMPLES: [string, string][] = [
  ["ריבועית", r`x^2-(m+1)x+m=0`],
  ["מקדם עם פרמטר", r`(m-1)x^2-2mx+m+3=0`],
  ["ממעלה ראשונה", r`(m^2-4)x=m-2`],
  ["אי־שוויון לכל x", r`(m-1)x^2-2mx+m+3>0`],
  ["אי־שוויון לפי m", r`x^2-(m+1)x+m<0`],
  ["עם x⁴", r`x^4-2mx^2+m+2=0`],
  ["מעריכית", r`4^x-2m\cdot 2^x+m+2=0`],
  ["אי־שוויון מעריכי", r`4^x-2m\cdot 2^x+9>0`],
];
const WHERE: [Where, string][] = [["positive", "שניהם חיוביים"], ["negative", "שניהם שליליים"], ["opposite", "סימנים שונים"], ["above", "שניהם גדולים ממספר"], ["below", "שניהם קטנים ממספר"], ["between", "המספר ביניהם"]];
const BETWEEN: [Between, string][] = [["squares", "סכום הריבועים"], ["inverse", "סכום ההופכיים"], ["difference", "ההפרש ביניהם"], ["ratio", "אחד גדול פי"], ["sum", "הסכום"], ["product", "המכפלה"]];

export function ParameterPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("parameter.f", EXAMPLES[0][1], selected, (l) => void readGiven(l));
  const [task, setTask] = useKept<Task>("parameter.task", "count");
  const [where, setWhere] = useKept<Where>("parameter.where", "positive");
  const [relation, setRelation] = useKept<Between>("parameter.relation", "squares");
  const [k, setK] = useKept("parameter.k", "2");
  const fits = useMemo(() => { try { return tasksFor(readGiven(latex)); } catch { return []; } }, [latex]);
  const real = fits.includes(task) ? task : fits[0];
  const number = real === "root" || real === "bigger" || real === "relation" || (real === "signs" && /above|below|between/.test(where));
  const { value, error } = useMemo(() => attempt(() => solveParameter(latex, { task: real ?? task, where, relation, k: number ? need(k, "המספר") : 0 })), [latex, real, task, where, relation, k, number]);
  return (
    <ToolPanel title="חקירת פרמטר" onClose={onClose}>
      {field("המשוואה או אי־השוויון", EXAMPLES)}
      {real && (
        <div className="tool-row">
          <Pick label="השאלה" value={real} onChange={setTask} options={fits.map((t) => [t, TASKS[t]] as [Task, string])} />
          {real === "signs" && <Pick label="השורשים" value={where} onChange={setWhere} options={WHERE} />}
          {real === "relation" && <Pick label="הקשר" value={relation} onChange={setRelation} options={BETWEEN} />}
          {number && <Field label={real === "root" ? "השורש" : "המספר"} value={k} onChange={setK} width={80} />}
        </div>
      )}
      {error && <Problem text={error} />}
      {value && <Solution answer={value} board={board} />}
    </ToolPanel>
  );
}
