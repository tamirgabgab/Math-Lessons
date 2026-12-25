import type { ToolProps } from "../board/boardActions";
import { AnswerList } from "../ui/AnswerList";
import { ToolPanel } from "../ui/ToolPanel";
import { graphSeed } from "./plot";
import { signTableLatex } from "./signTable";
import { useFunction } from "./useFunction";

const TABLE_SIZE = 20;

export function InvestigatePanel({ board, onClose, selected }: ToolProps) {
  const { latex, status, form } = useFunction(selected);
  const result = status.kind === "done" ? status.result : null;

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
              <button className="btn small" onClick={() => board.graph(graphSeed(result))}>גרף עם הנקודות</button>
              <button className="btn small" onClick={() => board.graph(graphSeed(result, { marks: false }))}>גרף בלי הנקודות</button>
            </div>
          </section>
          <AnswerList title="שלבי החקירה" answers={result.rows} board={board} resetKey={result} />
        </>
      )}
    </ToolPanel>
  );
}
