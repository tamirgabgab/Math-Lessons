import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { useFormula } from "../../analysis/ui/useFormula";
import { bound, need } from "../../draw/nice";
import { attempt, Check, Choice, Field, Problem, SimPreview, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { svgToDataURL } from "../../math/latexToSvg";
import { ParaView } from "../../para/ParaView";
import { answersHidden } from "../../settings";
import { ALL, simPicture } from "../../sim";
import { compile } from "../../sim/plane";
import { written } from "../../steps/radical";
import { tex } from "../../steps/common";
import { useFourUnits } from "../../profiles/scope";
import { ToolPanel } from "../../ui/ToolPanel";
import { BEYOND_FOUR, SITUATIONS, situation, type SituationId } from "../situations";
import { findOptimum, show, solveSituation, type Goal } from "../solve";
import { LettersOptimum } from "./LettersOptimum";

const r = String.raw;
const EXAMPLES: [string, string][] = [["פולינום", "f(x)=x^3-3x"], ["שורש", r`f(x)=x\sqrt{6-x}`], ["מעריכית", "f(x)=xe^{-x}"]];

export function OptimumPanel(props: ToolProps) {
  const [letters, setLetters] = useKept("optimum.withLetters", false);
  const choice = <Choice label="המספרים בשאלה" value={letters ? "letters" : "numbers"} onChange={(v) => setLetters(v === "letters")} options={[["numbers", "ידועים"], ["letters", "עם פרמטרים"]]} />;
  return letters ? <ToolPanel title="בעיות קיצון" onClose={props.onClose}>{choice}<LettersOptimum board={props.board} /></ToolPanel> : <Numbers {...props} choice={choice} />;
}
function Numbers({ board, onClose, selected, choice }: ToolProps & { choice: React.ReactNode }) {
  const four = useFourUnits();
  const [kept, setKind] = useKept<SituationId | "own">("optimum.kind", selected ? "own" : "parabola");
  const kind = four && kept !== "own" && BEYOND_FOUR.includes(kept) ? "parabola" : kept;
  // each situation remembers its own numbers
  const [numbers, setNumbers] = useKept<Record<string, string[]>>("optimum.numbers", {});
  const [latex, field] = useFormula("optimum.f", "f(x)=x^3-3x", selected, compile);
  const [from, setFrom] = useKept("optimum.from", "0");
  const [to, setTo] = useKept("optimum.to", "3");
  const [closed, setClosed] = useKept("optimum.closed", true);
  const [goal, setGoal] = useKept<Goal>("optimum.goal", "max");
  const own = kind === "own" ? null : situation(kind);
  const typed = own ? own.params.map((p, i) => numbers[own.id]?.[i] ?? String(p.initial)) : [];
  const key = typed.join("|");

  const { value, error } = useMemo(() => attempt(() => {
    if (own) {
      const params = own.params.map((p, i) => {
        const v = need(typed[i], p.label);
        if (v < p.min || v > p.max) throw new Error(`${p.label}: צריך מספר בין ${p.min} ל-${p.max}`);
        return v;
      });
      const wrong = own.wrong?.(params);
      if (wrong) throw new Error(wrong);
      const b = own.build(params);
      const x = Number((b.view[0] + (b.view[1] - b.view[0]) * 0.2).toPrecision(3));
      return { story: b.story, solution: solveSituation(b, own.goal, own.what), state: { kind: own.id, p1: params[0], p2: params[1] ?? 0, x, from: x, to: x } };
    }
    const c = compile(latex);
    const [a, b] = [bound(from, "מ-"), bound(to, "עד")];
    if (!(a < b)) throw new Error("הקצה הראשון צריך להיות קטן מהשני");
    const name = c.latex.slice(0, c.latex.indexOf("("));
    const solution = findOptimum(c.expr, c.v, name, a, b, goal, closed);
    const word = goal === "max" ? "הגדול" : "הקטן";
    return {
      story: `מצא את הערך ${word} ביותר של הפונקציה $${name}(${c.v})=${tex(c.expr)}$${Number.isFinite(a) || Number.isFinite(b) ? ` בתחום $${Number.isFinite(a) ? `${tex(written(a).expr)}${closed ? "\\le " : "<"}` : ""}${c.v}${Number.isFinite(b) ? `${closed ? "\\le " : "<"}${tex(written(b).expr)}` : ""}$` : ""}.`,
      solution: { ...solution, steps: [...solution.steps, { text: `**תשובה.** הערך ${word} ביותר: $${name}${show(solution.value)}$. הוא מתקבל כאשר $${c.v}${show(solution.x)}$.` }] },
      state: null,
    };
    // `typed` is rebuilt on every render; its text is `key`
  }), [own, key, latex, from, to, closed, goal]);
  const picture = useMemo(() => (value?.state ? svgToDataURL(simPicture("optimum", value.state, answersHidden() ? [] : [ALL]).svg) : null), [value]);
  const set = (i: number, text: string) => own && setNumbers({ ...numbers, [own.id]: typed.map((t, j) => (j === i ? text : t)) });

  return (
    <ToolPanel
      title="בעיות קיצון"
      onClose={onClose}
      footer={own ? <button className="btn primary" disabled={!value?.state} onClick={() => value?.state && board.simulation("optimum", value.state)}>הוסף את ההדמיה</button> : undefined}
    >
      {choice}
      <Choice label="המצב" value={kind} onChange={setKind} options={[...SITUATIONS.filter((s) => !(four && BEYOND_FOUR.includes(s.id))).map((s) => [s.id, s.title] as const), ["own", "פונקציה משלי"] as const]} />
      {own ? (
        <div className="tool-row">{own.params.map((p, i) => <Field key={`${own.id}${i}`} label={p.label} value={typed[i]} onChange={(t) => set(i, t)} width={150} />)}</div>
      ) : (
        <>
          {field("הפונקציה", EXAMPLES)}
          <div className="tool-row">
            <Field label="התחום, מ-" value={from} onChange={setFrom} width={110} />
            <Field label="עד (גם ∞)" value={to} onChange={setTo} width={110} />
          </div>
          <Check label="הקצוות שייכים לתחום" value={closed} onChange={setClosed} />
          <Choice label="מה מחפשים" value={goal} onChange={setGoal} options={[["max", "מקסימום"], ["min", "מינימום"]]} />
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={value.story} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => board.paragraph(value.story)}>הוסף את השאלה</button></div>
          </section>
          {picture && <SimPreview src={picture} alt="תצוגה מקדימה של ההדמיה" add={() => value?.state && board.simulation("optimum", value.state)} />}
          {!value.solution.verified && <Problem text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.solution.steps} board={board} explained />
        </>
      )}
    </ToolPanel>
  );
}
