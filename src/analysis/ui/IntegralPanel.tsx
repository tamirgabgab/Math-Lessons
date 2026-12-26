import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { bound, need } from "../../draw/nice";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { readFunction } from "../../investigate/investigate";
import { integralParts } from "../../solve/latexToGgb";
import { ParaView } from "../../para/ParaView";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { barsAnswers, barsBetween } from "../absolute";
import { antiderivativeAnswers, applications, newtonLeibniz, swappedAnswers } from "../applications";
import { FEYNMAN, feynmanAnswers } from "../feynman";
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

export function IntegralPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"steps" | "bounds" | "feynman">("int.mode", "steps");
  const [latex, field] = useFormula("int.f", r`\frac{x+5}{(x-1)(x+2)}`, selected, read);
  const [a, setA] = useKept("int.a", "0");
  const [b, setB] = useKept("int.b", "∞");
  const [exampleId, setExampleId] = useKept("int.feynman", FEYNMAN[0].id);
  const [parameter, setParameter] = useKept("int.parameter", FEYNMAN[0].start);
  const example = FEYNMAN.find((x) => x.id === exampleId) ?? FEYNMAN[0];
  // the other choice of u belongs to one function only
  const [turned, setTurned] = useState<string | null>(null);
  const swap = turned === latex;
  const { value, error } = useMemo(() => attempt(() => {
    if (mode === "feynman") return { main: feynmanAnswers(example, need(parameter, "a")), uses: [], canSwap: false };
    const { expr, v } = read(latex);
    if (mode === "steps") {
      const bars = barsAnswers(expr, v);
      if (bars) return { main: bars, uses: [], canSwap: false };
      const { answers, choice } = antiderivativeAnswers(expr, v);
      return { main: swap && choice ? swappedAnswers(expr, v, choice) : answers, uses: [], canSwap: !!choice };
    }
    const [lo, hi] = [bound(a, "הגבול התחתון"), bound(b, "הגבול העליון")];
    const whole = analyseIntegral(expr, v, lo, hi);
    const bars = whole.verdict === "proper" ? barsBetween(expr, v, lo, hi) : null;
    if (bars) return { main: bars, uses: applications(expr, v, lo, hi), canSwap: false };
    const F = whole.verdict === "proper" ? antiderivativeAnswers(expr, v).F : null;
    const newton = F && whole.value !== null ? newtonLeibniz(F, v, lo, hi, whole.value) : null;
    return { main: [...(newton ? [newton] : []), ...whole.answers], uses: whole.verdict === "proper" ? applications(expr, v, lo, hi) : [], canSwap: false };
  }), [mode, latex, a, b, example, parameter, swap]);
  return (
    <ToolPanel title="אינטגרלים" onClose={onClose}>
      <Choice label="סוג האינטגרל" value={mode} onChange={setMode} options={[["steps", "לא מסוים, בצעדים"], ["bounds", "עם גבולות"], ["feynman", "פיינמן (הרחבה)"]]} />
      {mode === "feynman" && (
        <>
          <p className="tool-hint">גזירה לפי פרמטר מתחת לסימן האינטגרל. בוחרים דוגמה, ואפשר לשנות את ערך הפרמטר.</p>
          {[...new Set(FEYNMAN.map((x) => x.group))].map((group) => (
            <div key={group} className="tool-row">
              <span className="muted small">{group}:</span>
              {FEYNMAN.filter((x) => x.group === group).map((x) => (
                <button key={x.id} type="button" className={`chip-btn formula-chip${x === example ? " on" : ""}`} aria-pressed={x === example} onClick={() => { setExampleId(x.id); setParameter(x.start); }}>
                  <ParaView source={`$${x.name}$`} />
                </button>
              ))}
            </div>
          ))}
          <Field label={<>ערך הפרמטר <bdi dir="ltr">a</bdi>{example.range !== "כל a" && <> (<bdi dir="ltr">{example.range}</bdi>)</>}</>} value={parameter} onChange={setParameter} width={200} />
        </>
      )}
      {mode !== "feynman" && field("הפונקציה", mode === "steps"
        ? [["שברים", r`\frac{x+5}{(x-1)(x+2)}`], ["הצבה", r`xe^{x^2}`], ["חלקים", r`x^2\sin x`], ["חוזר לעצמו", r`e^x\cos x`], ["טריגו", r`\sin^3 x`], ["שורש ומשולש", r`\sqrt{4-x^2}`], ["אוניברסלית", r`\frac{1}{2+\cos x}`]]
        : [["לא חסום בשני הקצוות", r`\frac{1}{\sqrt{x}(1+x)}`], ["פעמון", r`e^{-x^2}`], ["רגיל", r`\sqrt{x}`], ["ערך מוחלט", r`\left|x-1\right|`]])}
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
          {value.canSwap && (
            <div className="tool-row">
              <button type="button" className="chip-btn" onClick={() => setTurned(swap ? null : latex)}><bdi>{swap ? "חזרה לבחירה הטובה" : "החלף בין u ל-v'"}</bdi></button>
              <span className="muted small">{swap ? "כך זה נראה בבחירה ההפוכה" : "כדי להראות למה בחרנו כך"}</span>
            </div>
          )}
          <AnswerList title={mode === "bounds" ? "הבדיקה, שלב אחר שלב" : swap && value.canSwap ? "הבחירה ההפוכה" : "הפתרון בצעדים"} answers={value.main} board={board} resetKey={value} />
          {value.uses.length > 0 && <AnswerList title="שימושים: שטח, נפח ואורך" answers={value.uses} board={board} resetKey={value} />}
        </>
      )}
    </ToolPanel>
  );
}
