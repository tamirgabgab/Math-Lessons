import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { GraphButton } from "../../graph/GraphButton";
import { need } from "../../draw/nice";
import { attempt, Field, Problem, useKept } from "../../draw/ui";
import { readFunction } from "../../investigate/investigate";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { taylorLab } from "../taylor";
import { useFormula } from "./useFormula";

const r = String.raw;

export function TaylorPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("taylor.f", "e^x", selected, readFunction);
  const [at, setAt] = useKept("taylor.at", "0");
  const [order, setOrder] = useKept("taylor.order", "3");
  const [x, setX] = useKept("taylor.x", "1");
  const [error, setError] = useKept("taylor.error", "0.001");
  const { value, error: problem } = useMemo(() => attempt(() => {
    const f = readFunction(latex);
    if (f.parameters.length) throw new Error(`יש בפונקציה פרמטר ${f.parameters[0]}. צריך להציב בו מספר`);
    return taylorLab({ f: f.expr, v: f.v, at: need(at, "המרכז"), order: need(order, "הסדר"), x: x.trim() ? need(x, "x") : null, error: error.trim() ? need(error, "השגיאה") : null });
  }), [latex, at, order, x, error]);
  return (
    <ToolPanel title="מעבדת טיילור" onClose={onClose}>
      {field("הפונקציה", [["e^x", "e^x"], ["sin x", r`\sin x`], ["ln(1+x)", r`\ln(1+x)`], ["arctan x", r`\arctan x`], ["√(1+x)", r`\sqrt{1+x}`]])}
      <div className="tool-row">
        <Field label="המרכז a" value={at} onChange={setAt} width={90} />
        <Field label="הסדר n" value={order} onChange={setOrder} width={90} />
      </div>
      <div className="tool-row">
        <Field label="לקרב ב-x (לא חובה)" value={x} onChange={setX} width={150} />
        <Field label="שגיאה מותרת" value={error} onChange={setError} width={130} />
      </div>
      {problem && <Problem text={problem} />}
      {value && (
        <>
          <GraphButton board={board} seed={value.seed}>גרף עם מחוון לסדר</GraphButton>
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
