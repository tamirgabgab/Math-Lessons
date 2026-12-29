import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { readNumber } from "../../draw/nice";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import * as N from "../num";
import { lineOf, readExpr, readRows, type Problem as Given } from "../read";
import { RowsEditor, type Row } from "./Rows";
import { solveComplex, solveParseval, solvePoint, solveSeries, type Answer } from "../solve";

const r = String.raw;
type Task = "series" | "point" | "parseval" | "complex";
const TASKS: [Task, string][] = [["series", "הטור: a₀, aₙ ו-bₙ בצעדים"], ["point", "סכום של טור מספרים, בהצבת נקודה"], ["parseval", "סכום של טור מספרים, משוויון פרסבל"], ["complex", "הצורה המרוכבת, cₙ"]];
const row = (f: string, from = "-π", to = "π"): Row => ({ f, from, to });
const EXAMPLES: [string, Row[], string][] = [
  ["x", [row("x")], "π/2"],
  ["|x|", [row(r`\left|x\right|`)], "0"],
  ["x²", [row("x^2")], "π"],
  ["גל ריבועי", [row("-1", "-π", "0"), row("1", "0", "π")], "π/2"],
  ["חצי מ-x", [row("0", "-π", "0"), row("x", "0", "π")], "0"],
  ["e^x", [row("e^x")], "π"],
  ["|sin x|", [row(r`\left|\sin x\right|`)], "0"],
  ["מחזור 2", [row("x^2", "-1", "1")], "1"],
  ["מחזור 4", [row("0", "-2", "0"), row("1", "0", "1"), row("0", "1", "2")], "0"],
  ["מ-0 עד 2π", [row("π-x", "0", "2π")], "π/2"],
];
const START: Record<Task, (p: Given, at: string) => Answer> = {
  series: solveSeries,
  parseval: solveParseval,
  complex: solveComplex,
  point: (p, at) => {
    const v = readNumber(at);
    const x = v === null ? null : N.recognise(v);
    if (!x || x.length > 1) throw new Error("הנקודה צריכה להיות שבר או כפולה של π");
    return solvePoint(p, x);
  },
};

export function FourierPanel({ board, onClose, selected }: ToolProps) {
  const [rows, setRows] = useKept<Row[]>("fourier.rows", EXAMPLES[0][1], selected && fits(selected) ? [row(selected)] : null);
  const [task, setTask] = useKept<Task>("fourier.task", "series");
  const [at, setAt] = useKept("fourier.at", "π/2");
  const { value, error } = useMemo(() => attempt(() => { const p = readRows(rows); return { p, ...attempt(() => START[task](p, at)) }; }), [rows, task, at]);
  return (
    <ToolPanel title="טורי פורייה" onClose={onClose}>
      <Examples list={EXAMPLES} use={(next: Row[], point: string) => { setRows(next); setAt(point); }} />
      <RowsEditor rows={rows} setRows={setRows} label="מספר הקטעים במחזור" />
      <Pick<Task> label="מה מוצאים" value={task} onChange={setTask} options={TASKS} />
      {task === "point" && <Field label="הנקודה שמציבים" value={at} onChange={setAt} width={90} hint="בקפיצה הטור נותן את אמצע הקפיצה" />}
      {(error ?? value?.error) && <Problem text={(error ?? value?.error)!} />}
      {value && (
        <div className="tool-row">
          <button type="button" className="btn small" onClick={() => board.simulation("fourier", { rows: lineOf(rows), n: 5, x: Number((N.value(value.p.L) / 2).toFixed(3)) })}>הדמיה: הסכום מתקרב לפונקציה</button>
        </div>
      )}
      {value?.value && <Solution answer={value.value} board={board} />}
    </ToolPanel>
  );
}
function fits(latex: string): boolean {
  try { readExpr(latex); return true; } catch { return false; }
}
