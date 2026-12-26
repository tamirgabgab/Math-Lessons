import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { readNumber } from "../../draw/nice";
import { MathInput } from "../../math/MathInput";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import * as N from "../num";
import { lineOf, readExpr, readRows, type Problem as Given } from "../read";
import { solveComplex, solveParseval, solvePoint, solveSeries, type Answer } from "../solve";

const r = String.raw;
interface Row { f: string; from: string; to: string }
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
  const change = (i: number, next: Partial<Row>) => setRows(rows.map((x, j) => (j === i ? { ...x, ...next } : x)));
  const resize = (count: number) => {
    const last = rows[rows.length - 1];
    if (count < rows.length) setRows([...rows.slice(0, count - 1), { ...rows[count - 1], to: last.to }]);
    else {
      const [a, b] = [readNumber(last.from), readNumber(last.to)];
      const middle = a !== null && b !== null ? N.recognise((a + b) / 2) : null;
      const cut = middle && middle.length < 2 ? plain(middle) : "0";
      setRows([...rows.slice(0, -1), { ...last, to: cut }, { f: "0", from: cut, to: last.to }]);
    }
  };
  return (
    <ToolPanel title="טורי פורייה" onClose={onClose}>
      <Examples list={EXAMPLES} use={(next: Row[], point: string) => { setRows(next); setAt(point); }} />
      <Choice label="מספר הקטעים במחזור" value={String(rows.length)} onChange={(v) => resize(Number(v))} options={[["1", "1"], ["2", "2"], ["3", "3"], ["4", "4"]].filter(([v]) => Math.abs(Number(v) - rows.length) < 2) as [string, string][]} />
      {rows.map((x, i) => (
        <div key={`${rows.length}:${i}`} className="tool-section" role="group" aria-label={`קטע ${i + 1}`}>
          <div className="field">
            <span>{rows.length > 1 ? `f(x) בקטע ${i + 1}` : "f(x)"}</span>
            <MathInput label={`הפונקציה בקטע ${i + 1}`} value={x.f} onChange={(f) => change(i, { f })} />
          </div>
          <div className="tool-row">
            <Field label="מ-x" value={x.from} width={80} onChange={(from) => setRows(rows.map((y, j) => (j === i ? { ...y, from } : j === i - 1 ? { ...y, to: from } : y)))} />
            <Field label="עד x" value={x.to} width={80} onChange={(to) => setRows(rows.map((y, j) => (j === i ? { ...y, to } : j === i + 1 ? { ...y, from: to } : y)))} />
          </div>
        </div>
      ))}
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
/** π/2, as it's typed. */
function plain(a: N.Num): string {
  const [m] = a;
  if (!m) return "0";
  const n = `${m.q.n < 0n ? "-" : ""}${(m.q.n === 1n || m.q.n === -1n) && m.p ? "" : String(m.q.n).replace("-", "")}${m.p === 1 ? "π" : m.p ? `π^${m.p}` : ""}`;
  return m.q.d === 1n ? n : `${n}/${m.q.d}`;
}
function fits(latex: string): boolean {
  try { readExpr(latex); return true; } catch { return false; }
}
