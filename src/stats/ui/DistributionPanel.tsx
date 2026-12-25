import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { grid } from "../../draw/grid";
import { decimal, need, nice } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { distributionAnswers, readEvent } from "../answers";
import { buildChart } from "../chart";
import { eventRange, FAMILIES, FAMILY_IDS, type EventKind, type FamilyId } from "../distributions";
import { isFound, START, type Found, type Question } from "../identify";

const DISCRETE = [["eq", "בדיוק"], ["ge", "לפחות"], ["le", "לכל היותר"], ["between", "בין"]] as const;
const CONTINUOUS = [["le", "קטן מ-"], ["ge", "גדול מ-"], ["between", "בין"]] as const;
const plain = (v: number) => String(Number(v.toFixed(4)));

export function DistributionPanel({ board, onClose }: ToolProps) {
  const [mode, setMode] = useKept<"know" | "ask">("dist.mode", "know");
  const [id, setId] = useKept<FamilyId>("dist.id", "binomial");
  const [params, setParams] = useKept<Partial<Record<FamilyId, string[]>>>("dist.params", {});
  const [kind, setKind] = useKept<EventKind>("dist.kind", "ge");
  const [a, setA] = useKept("dist.a", "2");
  const [b, setB] = useKept("dist.b", "4");
  const [given, setGiven] = useKept<EventKind | "none">("dist.given", "none");
  const [ga, setGa] = useKept("dist.ga", "1");
  const [gb, setGb] = useKept("dist.gb", "3");
  const [p, setP] = useKept("dist.p", "");
  const [trail, setTrail] = useState<{ question: Question; answer: string }[]>([]);
  const [step, setStep] = useState<Question | Found>(START);

  const family = FAMILIES[id];
  const raw = params[id] ?? family.params.map((x) => x.initial);
  const kinds = family.kind === "discrete" ? DISCRETE : CONTINUOUS;
  // "exactly" has no meaning for a continuous variable
  const fit = (k: EventKind): EventKind => (kinds.some(([x]) => x === k) ? k : "ge");

  const { value, error } = useMemo(() => attempt(() => {
    const show = raw.some((x) => x.includes("/")) ? (v: number) => nice(v).latex : (v: number) => decimal(v).latex;
    const d = FAMILIES[id].make(raw.map((x, i) => need(x, family.params[i].label)), show);
    const event = (k: EventKind, x: string, y: string) => readEvent(fit(k), need(x, "הערך"), fit(k) === "between" ? need(y, "עד") : 0, d);
    const e = event(kind, a, b);
    const g = given === "none" ? null : event(given, ga, gb);
    const q = p.trim() ? need(p, "ההסתברות") : null;
    if (q !== null && !(q > 0 && q < 1)) throw new Error("ההסתברות צריכה להיות בין 0 ל-1");
    return { d, e, answers: distributionAnswers(d, e, g, q) };
  }), [id, raw.join("|"), kind, a, b, given, ga, gb, p]);
  const chart = useMemo(() => (value ? buildChart(value.d, ...eventRange(value.e)) : []), [value]);

  const use = (next: FamilyId) => {
    setId(next);
    setMode("know");
  };
  const restart = () => {
    setStep(START);
    setTrail([]);
  };
  const tableSize = value && value.d.kind === "discrete" ? value.d.support[1] - value.d.support[0] + 1 : Infinity;

  const values = (which: EventKind, x: string, setX: (v: string) => void, y: string, setY: (v: string) => void) => (
    <>
      <Field label={which === "between" ? "מ-" : "הערך"} value={x} onChange={setX} width={80} />
      {which === "between" && <Field label="עד" value={y} onChange={setY} width={80} />}
    </>
  );

  return (
    <ToolPanel title="מחשבון התפלגויות" onClose={onClose}>
      <Choice label="מה ידוע" value={mode} onChange={setMode} options={[["know", "אני יודע את ההתפלגות"], ["ask", "עזור לי לזהות"]]} />
      {mode === "ask" ? (
        <section className="tool-section" aria-live="polite">
          {trail.map(({ question, answer }) => <p key={question.text} className="tool-hint">{question.text} <b>{answer}</b></p>)}
          {isFound(step) ? (
            <>
              <h3>{FAMILIES[step.family].title}</h3>
              <p>{step.why}</p>
              <div className="tool-row">
                <button className="btn small primary" onClick={() => use(step.family)}>חשב עם ההתפלגות הזאת</button>
                <button className="btn small" onClick={() => board.paragraph(`**ההתפלגות:** ${FAMILIES[step.family].title}. ${step.why}`)}>הוסף ללוח</button>
              </div>
            </>
          ) : (
            <>
              <h3>{step.text}</h3>
              <div className="option-list">
                {step.options.map((o) => (
                  <button key={o.label} className="btn small" onClick={() => { setTrail([...trail, { question: step, answer: o.label }]); setStep(o.next); }}>{o.label}</button>
                ))}
              </div>
            </>
          )}
          {trail.length > 0 && <button className="btn small self-start" onClick={restart}>התחל מחדש</button>}
        </section>
      ) : (
        <>
          <Pick label="ההתפלגות" value={id} onChange={setId} options={FAMILY_IDS.map((f) => [f, `${FAMILIES[f].title} (${FAMILIES[f].kind === "discrete" ? "בדידה" : "רציפה"})`] as const)} />
          <p className="tool-hint">{family.when}</p>
          <div className="tool-row">
            {family.params.map((x, i) => <Field key={id + x.id} label={x.label} value={raw[i]} onChange={(v) => setParams({ ...params, [id]: raw.map((y, j) => (j === i ? v : y)) })} width={family.params.length > 2 ? 106 : 170} />)}
          </div>
          <div className="tool-row">
            <Pick label="X הוא" value={fit(kind)} onChange={setKind} options={kinds} />
            {values(fit(kind), a, setA, b, setB)}
          </div>
          <div className="tool-row">
            <Pick label="בהינתן ש-X" value={given === "none" ? "none" : fit(given)} onChange={setGiven} options={[["none", "בלי תנאי"], ...kinds]} />
            {given !== "none" && values(fit(given), ga, setGa, gb, setGb)}
          </div>
          <Field label="מהסתברות לערך: P(X ≤ x) שווה ל- (לא חובה)" value={p} onChange={setP} hint="0.95" width={260} />
          {error && <Problem text={error} />}
          {value && (
            <>
              <Preview skeletons={chart} />
              <div className="tool-row">
                <button className="btn small" onClick={() => board.diagram(chart)}>{value.d.kind === "discrete" ? "הוסף דיאגרמת עמודות" : "הוסף גרף צפיפות"}</button>
                {tableSize <= 11 && <button className="btn small" onClick={() => board.diagram(grid([["k", "P(X=k)"], ...Array.from({ length: tableSize }, (_, i) => value.d.support[0] + i).map((k) => [String(k), plain(value.d.pdf(k))])]))}>הוסף טבלת התפלגות</button>}
              </div>
              <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
            </>
          )}
        </>
      )}
    </ToolPanel>
  );
}
