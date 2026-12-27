import { useEffect, useState } from "react";
import type { BoardActions } from "../board/boardActions";
import { draggable } from "../board/drag";
import type { Answer } from "../draw/answers";
import { ParaView } from "../para/ParaView";
import { answersHidden } from "../settings";

/** Results that stay hidden until the teacher reveals them. `resetKey` changes when the exercise changes. */
export function AnswerList({ title, answers, board, resetKey }: { title: string; answers: readonly Answer[]; board: BoardActions; resetKey: unknown }) {
  const [shown, setShown] = useState<Set<string>>(new Set());
  const ids = answers.map((a) => a.id);
  useEffect(() => setShown(new Set(answersHidden() ? [] : ids)), [resetKey]);
  const allShown = ids.every((id) => shown.has(id));

  return (
    <section className="tool-section">
      <header className="tool-section-head">
        <h3>{title}</h3>
        <button className="chip-btn" onClick={() => setShown(new Set(allShown ? [] : ids))}>{allShown ? "הסתר הכול" : "חשוף הכול"}</button>
      </header>
      {answers.map((a) => (
        <article key={a.id} className="answer-row">
          <h4>{a.title}</h4>
          {shown.has(a.id) ? (
            <div className="answer-text" {...draggable(() => board.paragraph(`**${a.title}**\n${a.answer}`))}><ParaView source={a.answer} /></div>
          ) : (
            <button className="answer-hidden" onClick={() => setShown(new Set([...shown, a.id]))}>חשוף את התשובה</button>
          )}
          {a.verified === false && <p className="tool-warning">לא אומת, בדוק ידנית.</p>}
          <div className="tool-row">
            {a.question && <button className="btn small" onClick={() => board.paragraph(a.question!)}>הוסף שאלה</button>}
            <button className="btn small" onClick={() => board.paragraph(`**${a.title}**\n${a.answer}`)}>הוסף עם תשובה</button>
            {a.figure && shown.has(a.id) && <button className="btn small" onClick={() => board.diagram(a.figure!.shapes)}>{a.figure.name}</button>}
          </div>
        </article>
      ))}
    </section>
  );
}
