import type { BoardActions } from "../../board/boardActions";
import { Problem } from "../../draw/ui";
import type { Step } from "../../linalg/answers";
import { StepList } from "../../linalg/ui/parts";
import { Rich } from "../../math/Rich";
import { ParaView } from "../../para/ParaView";

export interface Shown { question: string; steps: Step[]; verified: boolean; note?: string }

/** The exercise in words, and under it the solution. */
export function Solution({ answer, title = "הפתרון", board, children }: { answer: Shown; title?: string; board: BoardActions; children?: React.ReactNode }) {
  return (
    <>
      <section className="tool-section" aria-label="השאלה">
        <ParaView source={answer.question} fontSize={14} />
        <div className="tool-row"><button className="btn small" onClick={() => void board.paragraph(answer.question)}>הוסף את השאלה</button></div>
      </section>
      {children}
      {!answer.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
      <StepList title={title} steps={answer.steps} board={board} explained />
      {answer.note && <p className="tool-hint"><Rich text={answer.note} /></p>}
    </>
  );
}

/** Ready exercises, each one filling several fields. */
export function Examples<T extends readonly unknown[]>({ list, use }: { list: readonly (readonly [string, ...T])[]; use: (...values: T) => void }) {
  return (
    <div className="tool-row">
      <span className="muted small">דוגמאות:</span>
      {list.map(([name, ...values]) => <button key={name} type="button" className="chip-btn" onClick={() => use(...(values as unknown as T))}><bdi dir={/[א-ת]/.test(name) ? "rtl" : "ltr"}>{name}</bdi></button>)}
    </div>
  );
}
