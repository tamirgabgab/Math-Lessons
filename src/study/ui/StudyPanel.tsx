import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { readFunction } from "../../investigate/investigate";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { ToolPanel } from "../../ui/ToolPanel";
import { study, type Section } from "../study";
import { Covered } from "./Covered";

const r = String.raw;
const EXAMPLES: [string, string][] = [
  ["פולינום", r`f(x)=x^3-3x^2`],
  ["רציונלית", r`f(x)=\frac{x^2}{x-1}`],
  ["זוגית", r`f(x)=\frac{x^2-1}{x^2-4}`],
  ["עם שורש", r`f(x)=x\sqrt{4-x^2}`],
  ["מעריכית", r`f(x)=xe^{-x}`],
  ["לוגריתמית", r`f(x)=\frac{\ln x}{x}`],
  ["טריגונומטרית", r`f(x)=\sin x+\cos x`],
];

export function StudyPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("study.f", EXAMPLES[1][1], selected, (l) => void readFunction(l));
  const [ranged, setRanged] = useKept("study.ranged", false);
  const [closed, setClosed] = useKept("study.closed", true);
  const [from, setFrom] = useKept("study.from", "0");
  const [to, setTo] = useKept("study.to", "2π");
  const [second, setSecond] = useKept("study.second", true);
  const [part, setPart] = useKept<Section["id"]>("study.part", "domain");
  // a wave without a range has infinitely many extrema
  const wave = useMemo(() => { try { return readFunction(latex).trig; } catch { return false; } }, [latex]);
  const within = ranged || wave;
  const { value, error } = useMemo(() => attempt(() => study(latex, within ? { from, to, closed } : null, second)), [latex, within, from, to, closed, second]);
  const shown = value?.sections.find((s) => s.id === part) ?? value?.sections[0];
  return (
    <ToolPanel
      title="חקירת פונקציה בצעדים"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!value} onClick={() => value && board.diagram(value.sketch)}>הוסף את הסקיצה</button>
          {value && <GraphButton board={board} seed={value.seed} slot="study">הוסף גרף</GraphButton>}
        </>
      }
    >
      {field("הפונקציה", EXAMPLES)}
      {wave ? <p className="tool-hint">פונקציה טריגונומטרית חוקרים בתחום סופי.</p> : <Check label="בתחום סופי" value={ranged} onChange={setRanged} />}
      {within && (
        <div className="tool-row">
          <Field label="מ-" value={from} onChange={setFrom} width={90} />
          <Field label="עד" value={to} onChange={setTo} width={90} />
          <Choice label="הקצוות" value={closed ? "in" : "out"} onChange={(v) => setClosed(v === "in")} options={[["in", "כולל"], ["out", "לא כולל"]]} />
        </div>
      )}
      <Check label="גם נגזרת שנייה: פיתול וקעירות" value={second} onChange={setSecond} />
      {error && <Problem text={error} />}
      {value && shown && (
        <>
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={value.question} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => void board.paragraph(value.question)}>הוסף את השאלה</button></div>
          </section>
          <Pick label="הסעיף" value={shown.id} onChange={setPart} options={value.sections.map((s) => [s.id, s.title] as [Section["id"], string])} />
          {!shown.verified && <Problem text="הבדיקה המספרית לא אישרה את הסעיף הזה. לא אומת, בדוק ידנית." />}
          <StepList key={shown.id} title={shown.title} steps={shown.steps} board={board} explained />
          <Covered title="הסקיצה" skeletons={value.sketch} />
        </>
      )}
    </ToolPanel>
  );
}
