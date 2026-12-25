import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { GraphButton } from "../../graph/GraphButton";
import { need } from "../../draw/nice";
import { attempt, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { readFunction } from "../../investigate/investigate";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { riemann, SUM_NAMES, type SumKind } from "../riemann";
import { useFormula } from "./useFormula";

export function RiemannPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("riemann.f", "x^2", selected, readFunction);
  const [a, setA] = useKept("riemann.a", "0");
  const [b, setB] = useKept("riemann.b", "2");
  const [n, setN] = useKept("riemann.n", "6");
  const [kind, setKind] = useKept<SumKind>("riemann.kind", "left");
  const { value, error } = useMemo(() => attempt(() => {
    const f = readFunction(latex);
    if (f.parameters.length) throw new Error(`יש בפונקציה פרמטר ${f.parameters[0]}. צריך להציב בו מספר`);
    const [from, to, parts] = [need(a, "a"), need(b, "b"), need(n, "n")];
    const room = (to - from) / 4;
    return { ...riemann({ e: f.expr, v: f.v, a: from, b: to, n: parts, kind }), sim: { latex, a: from, b: to, n: Math.min(parts, 100), kind, left: from - room, right: to + room } };
  }), [latex, a, b, n, kind]);
  const slider = kind !== "lower" && kind !== "upper";
  return (
    <ToolPanel title="סכומי רימן" onClose={onClose}>
      {field("הפונקציה")}
      <div className="tool-row">
        <Field label="a" value={a} onChange={setA} width={80} />
        <Field label="b" value={b} onChange={setB} width={80} />
        <Field label="מלבנים n" value={n} onChange={setN} width={90} />
      </div>
      <Pick label="גובה המלבן" value={kind} onChange={setKind} options={(Object.keys(SUM_NAMES) as SumKind[]).map((k) => [k, SUM_NAMES[k]] as const)} />
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={value.picture} />
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(value.picture)}>הוסף ציור</button>
            <button className="btn small" onClick={() => board.simulation("riemann", value.sim)}>הוסף הדמיה</button>
            {slider && <GraphButton board={board} seed={value.seed}>גרף עם מחוון ל-n</GraphButton>}
          </div>
          {!slider && <p className="tool-hint">בגרף עם מחוון יש קצה שמאלי, ימני ואמצע. בפונקציה עולה, הסכום התחתון הוא הקצה השמאלי והעליון הוא הימני.</p>}
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
