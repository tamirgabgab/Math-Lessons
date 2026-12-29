import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import type { El } from "../cases";
import { Q, sub } from "../field";
import { readVectors } from "../input";
import { vectorTex } from "../matrix";
import { gramSchmidtAnswers, integral, polynomialTex, standard } from "../orthogonal";
import { readValue } from "../read";
import { asState, canDraw } from "../../sim/space/gramSim";
import { StepList } from "./parts";
import { Lines } from "./SpacePanel";

type Kind = "tuple" | "poly";

export function GramSchmidtPanel({ board, onClose }: ToolProps) {
  const [space, setSpace] = useKept<Kind>("gs.space", "tuple");
  const [texts, setTexts] = useKept<Record<Kind, string>>("gs.texts", { tuple: "1, 1, 0\n1, 0, 1\n0, 1, 1", poly: "1\nx\nx^2" });
  const [from, setFrom] = useKept("gs.from", "0");
  const [to, setTo] = useKept("gs.to", "1");
  const { value, error } = useMemo(() => attempt(() => {
    const { s, sets } = readVectors("R", space, [texts[space]], ["רשימת הווקטורים"]);
    if (s.letter) throw new Error("כאן אפשר להכניס רק מספרים, בלי פרמטר");
    const vs = sets[0] as El[][];
    if (space === "tuple") return { given: `$${vs.map((v, i) => `v_{${i + 1}} = ${vectorTex(Q, v)}`).join("$, $")}$, עם המכפלה הסקלרית הרגילה.`, ...gramSchmidtAnswers(vs, standard(Q), (v) => vectorTex(Q, v), null) };
    const [a, b] = [from, to].map((t) => readValue(Q, t));
    if (sub(Q, b, a).n <= 0n) throw new Error("הקצה השמאלי של הקטע צריך להיות קטן מהימני");
    const product = `\\langle p,q\\rangle = \\int_{${Q.tex(a)}}^{${Q.tex(b)}} p(x)q(x)\\,dx`;
    return { given: `$${vs.map((v, i) => `v_{${i + 1}} = ${polynomialTex(v)}`).join("$, $")}$, עם המכפלה הפנימית $${product}$.`, ...gramSchmidtAnswers(vs, integral(a, b, polynomialTex), polynomialTex, product) };
  }), [space, texts, from, to]);
  return (
    <ToolPanel title="תהליך גרם-שמידט" onClose={onClose}>
      <Choice<Kind> label="המרחב" value={space} onChange={setSpace} options={[["tuple", "וקטורים ב-ℝⁿ"], ["poly", "פולינומים"]]} />
      <Lines label="הווקטורים" rows={4} value={texts[space]} onChange={(v) => setTexts({ ...texts, [space]: v })} />
      <p className="tool-hint">{space === "tuple" ? "כל וקטור בשורה: ‎1, 2, 3" : "כל פולינום בשורה: ‎1+2x-x^2. המכפלה הפנימית היא האינטגרל של p·q בקטע."}</p>
      {space === "poly" && (
        <div className="tool-row">
          <Field label="הקטע מ-" value={from} onChange={setFrom} width={90} />
          <Field label="עד" value={to} onChange={setTo} width={90} />
        </div>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <button className="btn small self-start" onClick={() => board.paragraph(`נתונים ${value.given}`)}>הוסף את הנתונים ללוח</button>
          {space === "tuple" && canDraw(texts.tuple) && <button className="btn small self-start" onClick={() => board.simulation("gram", { vs: asState(texts.tuple), t: 0 })}>הוסף הדמיה: ההיטלים במרחב</button>}
          <StepList title="התהליך בצעדים" steps={value.steps} board={board} />
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
