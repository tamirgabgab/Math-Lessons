import { useEffect, useState } from "react";
import type { ToolProps } from "../board/boardActions";
import { ParaView } from "../para/ParaView";
import { loadSetting } from "../settings";
import { ToolPanel } from "../ui/ToolPanel";
import type { Row, RowId } from "./investigate";
import { graphSeed } from "./plot";
import { signTableLatex } from "./signTable";
import { useFunction } from "./useFunction";

const TABLE_SIZE = 20;
const withAnswer = (row: Row) => `**${row.title}**\n${row.answer}`;

export function InvestigatePanel({ board, onClose, selected }: ToolProps) {
  const { latex, status, form } = useFunction(selected);
  const [shown, setShown] = useState<Set<RowId>>(new Set());
  const result = status.kind === "done" ? status.result : null;
  useEffect(() => setShown(result && !loadSetting("hideAnswers") ? new Set(result.rows.map((r) => r.id)) : new Set()), [result]);

  const allShown = result !== null && shown.size === result.rows.length;
  const reveal = (id: RowId) => setShown(new Set([...shown, id]));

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
          <section className="tool-section">
            <header className="tool-section-head">
              <h3>שלבי החקירה</h3>
              <button className="chip-btn" onClick={() => setShown(allShown ? new Set() : new Set(result.rows.map((r) => r.id)))}>{allShown ? "הסתר הכול" : "חשוף הכול"}</button>
            </header>
            {result.rows.map((row) => (
              <article key={row.id} className="answer-row">
                <h4>{row.title}</h4>
                {shown.has(row.id) ? (
                  <div className="answer-text"><ParaView source={row.answer} /></div>
                ) : (
                  <button className="answer-hidden" onClick={() => reveal(row.id)}>חשוף את התשובה</button>
                )}
                {!row.verified && <p className="tool-warning">לא אומת, בדוק ידנית.</p>}
                <div className="tool-row">
                  <button className="btn small" onClick={() => board.paragraph(row.question)}>הוסף שאלה</button>
                  <button className="btn small" onClick={() => board.paragraph(withAnswer(row))}>הוסף עם תשובה</button>
                </div>
              </article>
            ))}
          </section>
        </>
      )}
    </ToolPanel>
  );
}
