import { Fragment, useMemo, useState, type ReactNode } from "react";
import type { ToolProps } from "../../board/boardActions";
import { answersHidden } from "../../settings";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { StepList } from "../../linalg/ui/parts";
import { MathView } from "../../math/MathView";
import { ParaView } from "../../para/ParaView";
import type { Section } from "../../study/study";
import { Covered } from "../../study/ui/Covered";
import { ownParameters } from "../../sim/parameters";
import { studyLetters } from "../study";

/** The investigation of a function with letters: the cases, and the sections of the chosen one. */
export function LettersStudy({ board, latex, second }: { board: ToolProps["board"]; latex: string; second: boolean }) {
  const [known, setKnown] = useKept("letters.known", "");
  const [chosen, setChosen] = useKept("letters.case", "");
  const [part, setPart] = useKept<Section["id"]>("study.part", "domain");
  const [open, setOpen] = useState(!answersHidden());
  const all = useMemo(() => attempt(() => studyLetters(latex, known, second)), [latex, known, second]);
  const current = all.value?.cases.find((c) => c.id === chosen) ?? all.value?.cases[0];
  const { value, error } = useMemo(() => (current ? attempt(() => current.solve()) : { value: null, error: null }), [current]);
  const shown = value?.sections.find((s) => s.id === part) ?? value?.sections[0];
  const cases = all.value?.cases ?? [];
  return (
    <>
      <Field label="תנאים על הפרמטרים" value={known} onChange={setKnown} hint="למשל a>0, b≠0. בלי תנאי הכלי מחלק למקרים בעצמו." />
      {all.error && <Problem text={all.error} />}
      {all.value && (
        <section className="tool-section" aria-label="השאלה">
          <ParaView source={`${all.value.given}\nחקור את הפונקציה.`} fontSize={14} />
          <div className="tool-row"><button className="btn small" onClick={() => void board.paragraph(`${all.value!.given}\n${value?.question ?? "חקור את הפונקציה."}`)}>הוסף את השאלה</button></div>
        </section>
      )}
      {cases.length > 1 && (open ? (
        <>
          <Choice label="המקרה" value={current!.id} onChange={setChosen} options={cases.map((c) => [c.id, <Fragment key={c.id}><MathView latex={c.latex} fontSize={14} />{c.also.length > 0 && <> או <MathView latex={c.also.join(",\\ ")} fontSize={14} /></>}</Fragment>] as [string, ReactNode])} />
          {all.value?.note && <p className="tool-hint">{all.value.note}</p>}
        </>
      ) : (
        <button type="button" className="answer-hidden" onClick={() => setOpen(true)}>הצג את החלוקה למקרים ({cases.length})</button>
      ))}
      {error && <Problem text={error} />}
      {value && shown && (
        <>
          <Pick label="הסעיף" value={shown.id} onChange={setPart} options={value.sections.map((s) => [s.id, s.title] as [Section["id"], string])} />
          {!shown.verified && <Problem text="הבדיקה המספרית לא אישרה את הסעיף הזה. לא אומת, בדוק ידנית." />}
          <StepList key={`${current!.id}${shown.id}`} title={shown.title} steps={shown.steps} board={board} explained />
          <Covered title={value.example ? "הסקיצה, לדוגמה אחת" : "הסקיצה"} skeletons={value.sketch} />
          {value.example && <p className="tool-hint">הצורה של הגרף נכונה לכל המקרה. צוירה עבור <MathView latex={value.example} fontSize={13} />. בגרף אפשר להזיז את הפרמטרים.</p>}
          <div className="tool-row">
            <button className="btn primary" onClick={() => void board.diagram(value.sketch)}>הוסף את הסקיצה</button>
            <GraphButton board={board} seed={value.seed} slot="study">הוסף גרף</GraphButton>
            {!value.sections.some((s) => s.id === "period") && <button className="btn" title="הדמיה: מזיזים את הפרמטר ורואים איך הגרף והמקרה משתנים" onClick={() => board.simulation("parameters", ownParameters(latex))}>הוסף הדמיה</button>}
          </div>
        </>
      )}
    </>
  );
}
