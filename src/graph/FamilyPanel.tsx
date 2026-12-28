import { useDeferredValue, useMemo } from "react";
import { useFormula } from "../analysis/ui/useFormula";
import type { ToolProps } from "../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../draw/ui";
import { MathInput } from "../math/MathInput";
import { MathView } from "../math/MathView";
import { ToolPanel } from "../ui/ToolPanel";
import { familyOf, hasParameter, MOST, parametersOf } from "./family";
import { GraphButton } from "./GraphButton";

const EXAMPLES: [string, string][] = [["x² + a", "f(x)=x^2+a"], ["ax²", "f(x)=ax^2"], ["x³ - 3ax", "f(x)=x^3-3ax"], ["x / (x² + a)", "f(x)=\\frac{x}{x^2+a}"], ["e^(ax)", "f(x)=e^{ax}"], ["מעגל", "x^2+y^2=a^2"]];

/** A function with a parameter: several values together, a slider, or both, on one graph. */
export function FamilyPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("family.f", EXAMPLES[0][1], selected, (l) => { if (!hasParameter(l)) throw new Error(); });
  const [chosen, setLetter] = useKept("family.letter", "a");
  const [values, setValues] = useKept("family.values", "-2, 0, 3");
  const [min, setMin] = useKept("family.min", "-5");
  const [max, setMax] = useKept("family.max", "5");
  const [others, setOthers] = useKept<Record<string, string>>("family.others", {});
  const letters = useMemo(() => attempt(() => parametersOf(latex)).value ?? [], [latex]);
  const letter = letters.includes(chosen) ? chosen : (letters[0] ?? chosen);
  // the special values take a moment, and typing doesn't wait for them
  const input = useDeferredValue(useMemo(() => ({ latex, letter, values, min, max, others }), [latex, letter, values, min, max, others]));
  const { value, error } = useMemo(() => attempt(() => familyOf(input)), [input]);
  const name = (l: string) => <MathView latex={l} fontSize={16} />;

  return (
    <ToolPanel title="משפחת פונקציות" onClose={onClose} footer={value && <GraphButton board={board} seed={value.seed} slot="family">הוסף גרף</GraphButton>}>
      <div className="tool-section">
        {field("הפונקציה", EXAMPLES)}
        {letters.length > 1 && <Choice label="הפרמטר" value={letter} onChange={setLetter} options={letters.map((l) => [l, name(l)] as const)} />}
        {letters.filter((l) => l !== letter).map((l) => <Field key={l} label={<>הערך של {name(l)}</>} value={others[l] ?? "1"} onChange={(v) => setOthers({ ...others, [l]: v })} width={90} />)}
      </div>
      <div className="tool-section">
        <div className="field">
          <span>הערכים שמוצגים יחד</span>
          <MathInput label="הערכים שמוצגים יחד" value={values} onChange={setValues} />
        </div>
        <p className="tool-hint">עם פסיק ביניהם, עד {MOST} ערכים. בלי ערכים יש רק גרף אחד עם מחוון.</p>
        <div className="tool-row">
          <Field label="המחוון מ-" value={min} onChange={setMin} width={90} />
          <Field label="עד" value={max} onChange={setMax} width={90} />
        </div>
      </div>
      {error && <Problem text={error} />}
      {value && (
        <p className="tool-hint">
          מתחת לגרף בוחרים: כל הגרפים יחד, גרף אחד שזז עם המחוון, או שניהם.
          {value.special.length > 0 && ` יש שם גם כפתור מכוסה לכל ערך שבו משהו בגרף משתנה (${value.special.length}).`}
        </p>
      )}
    </ToolPanel>
  );
}
