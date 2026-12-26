import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { axes, classify, completing, nice, readForm } from "../quadratic";
import { matrixTex } from "../matrix";
import { StepList } from "./parts";

type Mode = "sign" | "squares" | "axes";
const EXAMPLES: Record<Mode, [string, string][]> = {
  sign: [["פרמטר", "x^2+2kxy+4y^2"], ["חיובית", "x^2+4xy+5y^2"], ["חיובית למחצה", "2x^2+2y^2+2z^2-2xy-2yz-2xz"], ["לא מוגדרת", "x^2+4xy+y^2"], ["פרמטר, 3 משתנים", "x^2+2xy+ky^2+2z^2+2yz"]],
  squares: [["שני משתנים", "x^2+4xy+y^2"], ["שלושה משתנים", "2x^2+3y^2+z^2+4xy-2xz"], ["בלי ריבועים", "xy+yz+xz"]],
  axes: [["אליפסה", "5x^2+4xy+2y^2"], ["היפרבולה", "x^2+4xy+y^2"], ["אליפסואיד", "2x^2+2y^2+2z^2+2xy+2yz+2xz"]],
};
const accepts = (latex: string) => void readForm(latex);

export function FormPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<Mode>("quadform.mode", "sign");
  const [latex, field] = useFormula("quadform.q", "x^2+4xy+5y^2", selected, accepts);
  const [level, setLevel] = useKept("quadform.level", "6");
  const { value, error } = useMemo(() => attempt(() => {
    const form = readForm(latex);
    const worked = mode === "sign" ? classify(form) : mode === "squares" ? completing(form) : axes(form, level);
    // the level curves are drawn in x and y
    const plane = form.names.join() === "x,y" && !form.s.letter;
    return { ...worked, form, given: `q\\left(${nice(form.names).join(", ")}\\right) = v^T${matrixTex(form.s.F, form.M)}v`, plane };
  }), [latex, mode, level]);
  return (
    <ToolPanel title="תבניות ריבועיות" onClose={onClose}>
      <Choice<Mode> label="מה לחשב" value={mode} onChange={setMode} options={[["sign", "הסימן (סילבסטר)"], ["squares", "השלמה לריבועים"], ["axes", "צירים ראשיים"]]} />
      {field("התבנית q", EXAMPLES[mode])}
      {mode === "sign" && <p className="tool-hint">עד 4 משתנים מתוך x, y, z, w. אפשר להוסיף פרמטר אחד, למשל k.</p>}
      {mode === "axes" && <Field label="לזהות את q = (אפשר להשאיר ריק)" value={level} onChange={setLevel} width={220} />}
      {error && <Problem text={error} />}
      {value && (
        <>
          <div className="tool-row">
            <button className="btn small" onClick={() => board.equation(value.given, 24)}>הוסף את הצורה המטריציונית</button>
            {value.plane && <button className="btn small" onClick={() => board.simulation("level", { f: latex, size: 4, x: 1.5, y: 1 })}>הוסף הדמיה: קווי הגובה</button>}
          </div>
          <StepList title="הפתרון בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
