import { useMemo, useState } from "react";
import type { ToolProps } from "../board/boardActions";
import { GraphButton } from "../graph/GraphButton";
import { MathView } from "../math/MathView";
import { ParaView } from "../para/ParaView";
import { useFourUnits } from "../profiles/scope";
import { ToolPanel } from "../ui/ToolPanel";
import { evaluate } from "./expr";
import { graphSeed, plotGrid, windowFor } from "./plot";
import { distractors, RELATED, relatedById, type RelatedId } from "./related";
import { useFunction } from "./useFunction";

/** What a student of 4 units knows about. */
const FOUR: readonly RelatedId[] = ["derivative", "negative", "abs", "reciprocal", "ln", "exp", "up", "stretch", "reflect"];

export function RelatedPanel({ board, onClose, selected }: ToolProps) {
  const { status, form } = useFunction(selected);
  const four = useFourUnits();
  const [id, setId] = useState<RelatedId>("derivative");
  const [param, setParam] = useState("2");
  const [quiz, setQuiz] = useState<{ answer: string; shown: boolean } | null>(null);
  const result = status.kind === "done" ? status.result : null;
  const kind = relatedById(id);
  const value = Number(param);

  const built = useMemo(() => {
    if (!result || (kind.param && !(Number.isFinite(value) && value !== 0))) return null;
    return kind.build(result.f.expr, result.f.v, value);
  }, [result, kind, value]);

  const addQuiz = () => {
    if (!result || !built) return;
    const { v, expr } = result.f;
    const at = (e: typeof expr) => (x: number) => evaluate(e, { [v]: x });
    const window = windowFor(result, [at(built)]);
    const xs = Array.from({ length: 120 }, (_, i) => window.left + ((window.right - window.left) * (i + 0.5)) / 120);
    const options = [built, ...distractors(expr, v, built, (e, x) => evaluate(e, { [v]: x }), xs, window)];
    const place = Math.floor(Math.random() * options.length);
    [options[0], options[place]] = [options[place], options[0]];
    board.paragraph(`איזה מהגרפים הבאים מתאים לפונקציה $${kind.latex.replace("c", kind.param === "c" ? String(value) : "c").replace("ax", kind.param === "a" ? `${value}x` : "ax")}$? נמק.`);
    board.picture(plotGrid(options.map(at), window));
    setQuiz({ answer: ["א", "ב", "ג", "ד"][place], shown: false });
  };

  return (
    <ToolPanel title="פונקציות קשורות" onClose={onClose}>
      {form("המשך עם הפונקציה הזאת")}
      {result && (
        <>
          <section className="tool-section">
            <h3>הפונקציה החדשה</h3>
            <div className="related-grid" role="radiogroup" aria-label="הפונקציה החדשה">
              {RELATED.filter((r) => !four || FOUR.includes(r.id)).map((r) => (
                <button key={r.id} role="radio" aria-checked={r.id === id} className={`related-btn ${r.id === id ? "on" : ""}`} onClick={() => { setId(r.id); setQuiz(null); }}>
                  <MathView latex={r.latex} fontSize={16} />
                  <span className="small">{r.title}</span>
                </button>
              ))}
            </div>
            {kind.param && (
              <label className="mini-field">
                <bdi dir="ltr">{kind.param} =</bdi>
                <input dir="ltr" value={param} onChange={(e) => setParam(e.target.value)} />
                {!built && <span className="eq-error">צריך מספר שונה מ-0</span>}
              </label>
            )}
          </section>
          <section className="tool-section">
            <h3>כללי המעבר</h3>
            <div className="answer-text"><ParaView source={kind.rules.map((r) => `- ${r}`).join("\n")} fontSize={14} /></div>
          </section>
          <section className="tool-section">
            <h3>הוספה ללוח</h3>
            <div className="tool-row">
              {built && <GraphButton board={board} slot="both" seed={graphSeed(result, { marks: false, extra: [{ expr: built }] })}>שני הגרפים יחד</GraphButton>}
              <GraphButton board={board} slot="f" seed={graphSeed(result, { marks: false })}>רק הגרף של f</GraphButton>
              <button className="btn small" onClick={() => board.paragraph(kind.rules.map((r) => `- ${r}`).join("\n"))}>כללי המעבר</button>
              <button className="btn small" disabled={!built} onClick={addQuiz}>שאלת זיהוי עם ארבעה גרפים</button>
            </div>
            {quiz && (
              <div className="tool-row">
                {quiz.shown ? <strong>התשובה הנכונה: גרף {quiz.answer}</strong> : <button className="answer-hidden" onClick={() => setQuiz({ ...quiz, shown: true })}>חשוף איזה גרף נכון</button>}
              </div>
            )}
          </section>
        </>
      )}
    </ToolPanel>
  );
}
