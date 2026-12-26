import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { desmosNumber, type GraphSeed } from "../../graph/seed";
import { toLatex } from "../../investigate/expr";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { domain, termwise, type Answer } from "../domain";
import { EXAMPLES, FUNCTIONS, NUMBERS, RANGES, SUMS } from "../examples";
import { expand } from "../expand";
import { numberSum, sumOf } from "../sum";
import { baseOf, expression, readSeries, readSum } from "../term";
import { approach, readRange, uniform } from "../uniform";

type Task = "domain" | "termwise" | "sum" | "number" | "expand" | "uniform";
const TASKS: [Task, string][] = [
  ["domain", "רדיוס ההתכנסות ותחום ההתכנסות"],
  ["termwise", "גזירה ואינטגרציה איבר־איבר"],
  ["sum", "סכום של טור חזקות"],
  ["number", "סכום של טור מספרי בעזרת טור חזקות"],
  ["expand", "פיתוח של פונקציה לטור חזקות"],
  ["uniform", "התכנסות במידה שווה (מבחן ה-M)"],
];
/** Which question a selected equation asks: a series in x, a series of numbers, or a function. */
const fits = (l: string | undefined): Task | null => {
  if (!l) return null;
  try { readSeries(l, 1); return "domain"; } catch { /* something else */ }
  try { const { e } = readSum(l, 1); const t = JSON.stringify(e); if (/"name":"n"/.test(t)) return /"name":"x"/.test(t) ? "uniform" : "number"; } catch { /* something else */ }
  try { expand(l, 0); return "expand"; } catch { return null; }
};

export function PowersPanel({ board, onClose, selected }: ToolProps) {
  const start = useMemo(() => fits(selected), [selected]);
  const [task, setTask] = useKept<Task>("powers.task", "domain", start);
  const own = (t: Task) => (start === t ? selected : undefined);
  const [series, seriesField, setSeries] = useFormula("powers.series", EXAMPLES[0][1], own("domain"), () => {});
  const [number, numberField, setNumber] = useFormula("powers.number", NUMBERS[0][1], own("number"), () => {});
  const [f, functionField, setFunction] = useFormula("powers.function", FUNCTIONS[0][1], own("expand"), () => {});
  const [general, generalField, setGeneral] = useFormula("powers.general", RANGES[0][1], own("uniform"), () => {});
  const [from, setFrom] = useKept("powers.from", { series: "1", number: "1", uniform: "1" });
  const [at, setAt] = useKept("powers.at", "0");
  const [range, setRange] = useKept("powers.range", RANGES[0][3]);
  const answer = useMemo(() => attempt((): { solved: Answer; seed?: GraphSeed; graph?: string } => {
    const first = (v: string) => { const n = need(v, "n ההתחלתי"); if (!Number.isInteger(n) || n < 0) throw new Error("הסכום מתחיל ממספר שלם שאינו שלילי"); return n; };
    if (task === "number") return { solved: numberSum(number, first(from.number)) };
    if (task === "uniform") { const solved = uniform(general, first(from.uniform), readRange(range)); return { solved, seed: solved.seed, graph: "הסכום החלקי מול הרצועה S±ε" }; }
    if (task === "expand") {
      const x0 = need(at, "x₀");
      const solved = expand(f, x0);
      const base = x0 ? `\\left(x-\\left(${desmosNumber(x0)}\\right)\\right)` : "x";
      const list = solved.coefs.slice(0, 31).map((c) => desmosNumber(c)).join(",");
      return { solved, seed: approach(`\\sum_{k=0}^{N}\\left[${list}\\right]\\left[k+1\\right]\\cdot ${base}^{k}`, solved.f, x0, solved.R), graph: "הפונקציה והסכומים החלקיים" };
    }
    const s = readSeries(series, first(from.series));
    if (task === "termwise") return { solved: termwise(s) };
    if (task === "domain") return { solved: domain(s) };
    const solved = sumOf(s);
    const { R, center } = domain(s);
    return { solved, seed: approach(`\\sum_{n=${s.from}}^{N}\\left(${toLatex(expression(s.coef, { base: baseOf(s), k: s.k, m: s.m }))}\\right)`, solved.F, center, R, s.from), graph: "הסכום והסכומים החלקיים" };
  }), [task, series, number, f, general, from, at, range]);
  const begin = (key: keyof typeof from) => <Field label="n מתחיל מ-" value={from[key]} onChange={(v) => setFrom({ ...from, [key]: v })} width={90} />;
  const list = task === "sum" ? SUMS : EXAMPLES;
  return (
    <ToolPanel title="טורי חזקות וטורי פונקציות" onClose={onClose}>
      <Pick<Task> label="השאלה" value={task} onChange={setTask} options={TASKS} />
      {(task === "domain" || task === "termwise" || task === "sum") && (
        <>
          <Examples list={list} use={(l, n) => { setSeries(l); setFrom({ ...from, series: n }); }} />
          {seriesField("האיבר הכללי, עם n ו-x")}
          {begin("series")}
        </>
      )}
      {task === "number" && (
        <>
          <Examples list={NUMBERS} use={(l, n) => { setNumber(l); setFrom({ ...from, number: n }); }} />
          {numberField("האיבר הכללי, עם n")}
          {begin("number")}
        </>
      )}
      {task === "expand" && (
        <>
          <Examples list={FUNCTIONS} use={(l, x0) => { setFunction(l); setAt(x0); }} />
          {functionField("הפונקציה")}
          <Field label="המרכז x₀" value={at} onChange={setAt} width={90} />
        </>
      )}
      {task === "uniform" && (
        <>
          <Examples list={RANGES} use={(l, n, I) => { setGeneral(l); setFrom({ ...from, uniform: n }); setRange(I); }} />
          {generalField("האיבר הכללי, עם n ו-x")}
          <div className="tool-row">
            {begin("uniform")}
            <Field label="הקטע" value={range} onChange={setRange} width={130} />
          </div>
          <p className="tool-hint">קטע נכתב למשל כך: [0,1], (-1,1), [0,∞), או R לכל הישר.</p>
        </>
      )}
      {answer.error && <Problem text={answer.error} />}
      {answer.value && (
        <Solution answer={answer.value.solved} board={board}>
          {answer.value.seed && <GraphButton board={board} seed={answer.value.seed}>{answer.value.graph}</GraphButton>}
        </Solution>
      )}
    </ToolPanel>
  );
}
