import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { GraphButton } from "../../graph/GraphButton";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { readFunction } from "../../investigate/investigate";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { functionEpsilon, sequenceEpsilon } from "../epsilon";
import { readTerm } from "../series";
import { useFormula } from "./useFormula";

const r = String.raw;

export function EpsilonPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"sequence" | "function">("eps.mode", "sequence");
  const [term, termField] = useFormula("eps.term", r`\frac{2n+1}{n+3}`, selected, readTerm);
  const [fn, fnField] = useFormula("eps.fn", "x^2", selected, readFunction);
  const [at, setAt] = useKept("eps.at", "3");
  const [eps, setEps] = useKept("eps.eps", "0.1");
  const [limit, setLimit] = useKept("eps.limit", "");
  const { value, error } = useMemo(() => attempt(() => {
    const e = need(eps, "ε");
    const L = limit.trim() ? need(limit, "L") : null;
    if (mode === "sequence") return sequenceEpsilon(readTerm(term), e, L);
    const f = readFunction(fn);
    if (f.parameters.length) throw new Error(`יש בפונקציה פרמטר ${f.parameters[0]}. צריך להציב בו מספר`);
    return functionEpsilon(f.expr, f.v, need(at, "הנקודה"), e, L);
  }), [mode, term, fn, at, eps, limit]);
  return (
    <ToolPanel title="המחשת אפסילון" onClose={onClose}>
      <Choice label="הגבול של" value={mode} onChange={setMode} options={[["sequence", "סדרה: ε ו-N"], ["function", "פונקציה: ε ו-δ"]]} />
      {mode === "sequence"
        ? termField("האיבר הכללי", [["מנה", r`\frac{2n+1}{n+3}`], ["מתחלף", r`\frac{(-1)^n}{\sqrt{n}}`]])
        : fnField("הפונקציה", [["פרבולה", "x^2"], ["חסומה כפול x", r`x\sin\frac{1}{x}`], ["עם חור", r`\frac{x^2-4}{x-2}`]])}
      <div className="tool-row">
        {mode === "function" && <Field label="x שואף ל-" value={at} onChange={setAt} width={90} />}
        <Field label="ε" value={eps} onChange={setEps} width={90} />
        <Field label="הגבול L (לא חובה)" value={limit} onChange={setLimit} width={140} />
      </div>
      {error && <Problem text={error} />}
      {value && (
        <>
          <GraphButton board={board} seed={value.seed}>גרף עם מחוון ל-ε</GraphButton>
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
