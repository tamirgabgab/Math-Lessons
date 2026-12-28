import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { setupFrom, type Given } from "../complementInput";
import { complementAnswers } from "../complement";
import { StepList } from "./parts";
import { Lines } from "./SpacePanel";

const START = {
  tuple: { vectors: "1, 1, 0\n0, 1, 1", equations: "x+y-z=0", v: "1, 2, 6" },
  poly: { vectors: "1\nx", equations: "a+b+c=0", v: "x^2" },
};

export function ComplementPanel({ board, onClose }: ToolProps) {
  const [space, setSpace] = useKept<Given["space"]>("perp.space", "tuple");
  const [by, setBy] = useKept<Given["by"]>("perp.by", "vectors");
  const [texts, setTexts] = useKept("perp.texts", START);
  const [degree, setDegree] = useKept("perp.degree", "2");
  const [from, setFrom] = useKept("perp.from", "0");
  const [to, setTo] = useKept("perp.to", "1");
  const now = texts[space];
  const set = (key: keyof typeof now) => (value: string) => setTexts({ ...texts, [space]: { ...now, [key]: value } });
  const { value, error } = useMemo(() => attempt(() => {
    const { told, setup } = setupFrom({ space, by, text: now[by], v: now.v, degree, from, to });
    return { told, ...complementAnswers(setup) };
  }), [space, by, now, degree, from, to]);
  return (
    <ToolPanel title="הטלה ומשלים מאונך" onClose={onClose}>
      <Choice<Given["space"]> label="המרחב" value={space} onChange={setSpace} options={[["tuple", "וקטורים ב-ℝⁿ"], ["poly", "פולינומים"]]} />
      <Choice<Given["by"]> label="U נתון לפי" value={by} onChange={setBy} options={[["vectors", "וקטורים שפורשים"], ["equations", "משוואות"]]} />
      <Lines label={by === "vectors" ? "הווקטורים שפורשים את U" : "המשוואות של U"} value={now[by]} onChange={set(by)} />
      <p className="tool-hint">
        {by === "vectors" ? (space === "tuple" ? "כל וקטור בשורה: ‎1, 2, 3" : "כל פולינום בשורה: ‎1+2x-x^2") : space === "tuple" ? "כל משוואה בשורה: ‎x+y-z=0. המשתנים הם x, y, z, w או x1, x2 וכן הלאה." : "כל משוואה בשורה, על המקדמים של a+bx+cx²+dx³: ‎a+b+c=0 הם הפולינומים שמתאפסים ב-1."}
      </p>
      <Field label="הווקטור v" value={now.v} onChange={set("v")} />
      {space === "poly" && (
        <div className="tool-row">
          <Field label="מעלה עד" value={degree} onChange={setDegree} width={90} />
          <Field label="המכפלה בקטע מ-" value={from} onChange={setFrom} width={110} />
          <Field label="עד" value={to} onChange={setTo} width={90} />
        </div>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(value.told)}>הוסף את הנתונים ללוח</button>
          <StepList title="הפתרון בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
