import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { need } from "../../draw/nice";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { readFunction } from "../../investigate/investigate";
import { integralParts } from "../../solve/latexToGgb";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { antiderivativeAnswers, applications, newtonLeibniz } from "../applications";
import { analyseIntegral } from "../improper";
import { useFormula } from "./useFormula";

const r = String.raw;

/** "\int_0^1 x^2\,dx" → "x^2". Limits are typed in their own fields. */
const integrand = (latex: string) => integralParts(latex)?.body ?? latex;
const read = (latex: string) => {
  const f = readFunction(integrand(latex));
  if (f.parameters.length) throw new Error(`יש בפונקציה פרמטר ${f.parameters[0]}. צריך להציב בו מספר`);
  return f;
};
const bound = (raw: string, name: string) => {
  const m = /^\s*([+-]?)\s*(∞|inf|infinity|oo|אינסוף)\s*$/i.exec(raw);
  return m ? (m[1] === "-" ? -Infinity : Infinity) : need(raw, name);
};

export function IntegralPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"steps" | "bounds">("int.mode", "steps");
  const [latex, field] = useFormula("int.f", r`\frac{x+5}{(x-1)(x+2)}`, selected, read);
  const [a, setA] = useKept("int.a", "0");
  const [b, setB] = useKept("int.b", "∞");
  const { value, error } = useMemo(() => attempt(() => {
    const { expr, v } = read(latex);
    if (mode === "steps") return { main: antiderivativeAnswers(expr, v).answers, uses: [] };
    const [lo, hi] = [bound(a, "הגבול התחתון"), bound(b, "הגבול העליון")];
    const whole = analyseIntegral(expr, v, lo, hi);
    const F = whole.verdict === "proper" ? antiderivativeAnswers(expr, v).F : null;
    const newton = F && whole.value !== null ? newtonLeibniz(F, v, lo, hi, whole.value) : null;
    return { main: [...(newton ? [newton] : []), ...whole.answers], uses: whole.verdict === "proper" ? applications(expr, v, lo, hi) : [] };
  }), [mode, latex, a, b]);
  return (
    <ToolPanel title="אינטגרלים" onClose={onClose}>
      <Choice label="סוג האינטגרל" value={mode} onChange={setMode} options={[["steps", "לא מסוים, בצעדים"], ["bounds", "עם גבולות"]]} />
      {field("הפונקציה", mode === "steps"
        ? [["שברים", r`\frac{x+5}{(x-1)(x+2)}`], ["הצבה", r`xe^{x^2}`], ["חלקים", r`x^2\sin x`], ["טריגו", r`\sin^3 x`]]
        : [["לא חסום בשני הקצוות", r`\frac{1}{\sqrt{x}(1+x)}`], ["פעמון", r`e^{-x^2}`], ["רגיל", r`\sqrt{x}`]])}
      {mode === "bounds" && (
        <>
          <div className="tool-row">
            <Field label="הגבול התחתון" value={a} onChange={setA} width={120} />
            <Field label="הגבול העליון" value={b} onChange={setB} width={120} />
            <button type="button" className="chip-btn" onClick={() => setB("∞")}>עד ∞</button>
            <button type="button" className="chip-btn" onClick={() => setA("-∞")}>מ- ∞-</button>
          </div>
          <p className="tool-hint">נקודות בעיה בתוך הקטע מתגלות לבד, והאינטגרל מפוצל בהן.</p>
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <AnswerList title={mode === "steps" ? "הפתרון בצעדים" : "הבדיקה, שלב אחר שלב"} answers={value.main} board={board} resetKey={value} />
          {value.uses.length > 0 && <AnswerList title="שימושים: שטח, נפח ואורך" answers={value.uses} board={board} resetKey={value} />}
        </>
      )}
    </ToolPanel>
  );
}
