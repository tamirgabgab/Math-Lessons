import { useMemo } from "react";
import { describe, discontinuities } from "../analysis/points";
import type { ToolProps } from "../board/boardActions";
import { GraphButton } from "../graph/GraphButton";
import { AnswerList } from "../ui/AnswerList";
import { ToolPanel } from "../ui/ToolPanel";
import { graphSeed } from "./plot";
import { signTableLatex } from "./signTable";
import { useFunction } from "./useFunction";

const TABLE_SIZE = 20;

export function InvestigatePanel({ board, onClose, selected }: ToolProps) {
  const { latex, status, form } = useFunction(selected);
  const result = status.kind === "done" ? status.result : null;
  const breaks = useMemo(() => (result ? discontinuities(result.f.expr, result.f.v, -50, 50).slice(0, 8) : []), [result]);

  return (
    <ToolPanel title="חוקר הפונקציות" onClose={onClose}>
      {form("חקור את הפונקציה")}
      {result && (
        <>
          <section className="tool-section">
            <h3>הוספה ללוח</h3>
            <div className="tool-row">
              <button className="btn small" onClick={() => board.equation(latex)}>הפונקציה</button>
              <button className="btn small" onClick={() => board.paragraph(result.rows.map((r, i) => `${i + 1}. ${r.question}`).join("\n"))}>כל השאלות</button>
              <button className="btn small" onClick={() => board.equation(signTableLatex(result, { filled: false }), TABLE_SIZE)}>טבלה ריקה</button>
              <button className="btn small" onClick={() => board.equation(signTableLatex(result), TABLE_SIZE)}>טבלה מלאה</button>
              <GraphButton board={board} slot="marks" seed={graphSeed(result)}>גרף עם הנקודות</GraphButton>
              <GraphButton board={board} slot="plain" seed={graphSeed(result, { marks: false })}>גרף בלי הנקודות</GraphButton>
            </div>
          </section>
          <AnswerList title="שלבי החקירה" answers={result.rows} board={board} resetKey={result} />
          {breaks.length > 0 && (
            <details className="tool-details">
              <summary>מיון נקודות אי-רציפות</summary>
              <AnswerList title="סוגי אי-הרציפות" answers={breaks.map((d, i) => ({ id: String(i), title: `נקודה ${i + 1}`, answer: describe(d), verified: d.kind !== "unknown" }))} board={board} resetKey={result} />
            </details>
          )}
        </>
      )}
    </ToolPanel>
  );
}
