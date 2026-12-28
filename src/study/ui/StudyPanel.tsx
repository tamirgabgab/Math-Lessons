import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { describe, discontinuities } from "../../analysis/points";
import { graphSeed } from "../../investigate/plot";
import { signTableLatex } from "../../investigate/signTable";
import { useFunction } from "../../investigate/useFunction";
import { readFunction } from "../../investigate/investigate";
import { AnswerList } from "../../ui/AnswerList";
import { useFourUnits } from "../../profiles/scope";
import { FindLetters } from "../../letters/ui/FindLetters";
import { LettersStudy } from "../../letters/ui/LettersStudy";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { ToolPanel } from "../../ui/ToolPanel";
import { extremumWays } from "../../ways/extremum";
import { OtherWay } from "../../ways/ui/OtherWay";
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
  ["עם פרמטר", r`f(x)=x^3-3ax`],
  ["שני פרמטרים", r`f(x)=\frac{x^2+a}{x-b}`],
  ["פרמטר בתוך הסינוס", r`f(x)=a\sin(bx)+c`],
  ["פרמטר במעריך", r`f(x)=2^{ax}-x`],
];

/** 4 units: no waves, and no asymptote that is neither vertical nor horizontal. */
const FOUR_EXAMPLES: [string, string][] = [["פולינום", r`f(x)=x^3-3x^2`], ["רציונלית", r`f(x)=\frac{4x}{x^2+1}`], ["עם אסימפטוטות", r`f(x)=\frac{x^2-1}{x^2-4}`], ["עם שורש", r`f(x)=x\sqrt{6-x}`], ["מעריכית", r`f(x)=xe^{-x}`], ["לוגריתמית", r`f(x)=x\ln x`], ["עם פרמטר", r`f(x)=x^3-3ax`]];
const SECOND = ["second", "inflection", "concavity"];

type How = "full" | "quick";
/** What both sides of the tool have: the choice, and the function that is passed from one to the other. */
interface Side extends ToolProps { choice: ReactNode; onFunction: (latex: string) => void }

export function StudyPanel(props: ToolProps) {
  const [how, setHow] = useKept<How>("study.how", "full");
  const [latex, setLatex] = useState(props.selected);
  const choice = <Choice label="איך" value={how} onChange={setHow} options={[["full", "כל הדרך, כמו במחברת"], ["quick", "תשובה מהירה"]]} />;
  const Side = how === "full" ? FullStudy : QuickStudy;
  return <Side {...props} selected={latex} onFunction={setLatex} choice={choice} />;
}

function FullStudy({ board, onClose, selected, choice, onFunction }: Side) {
  const four = useFourUnits();
  const examples = four ? FOUR_EXAMPLES : EXAMPLES;
  const [latex, field, setLatex] = useFormula("study.f", examples[1][1], selected, (l) => void readFunction(l));
  useEffect(() => onFunction(latex), [latex, onFunction]);
  const [ranged, setRanged] = useKept("study.ranged", false);
  const [closed, setClosed] = useKept("study.closed", true);
  const [from, setFrom] = useKept("study.from", "0");
  const [to, setTo] = useKept("study.to", "2π");
  const [keptSecond, setSecond] = useKept("study.second", true);
  const second = keptSecond && !four;
  const [part, setPart] = useKept<Section["id"]>("study.part", "domain");
  // a wave without a range has infinitely many extrema
  const wave = useMemo(() => { try { return readFunction(latex).trig; } catch { return false; } }, [latex]);
  const letters = useMemo(() => { try { return readFunction(latex).parameters; } catch { return []; } }, [latex]);
  const [aim, setAim] = useKept<"study" | "find">("letters.aim", "study");
  const within = ranged || wave;
  const { value, error } = useMemo(() => attempt(() => (letters.length ? null : study(latex, within ? { from, to, closed } : null, second))), [letters, latex, within, from, to, closed, second]);
  const ways = useMemo(() => (value && !four ? extremumWays(latex, within ? { from, to, closed } : null) : []), [value, four]);
  const shown = value?.sections.find((s) => s.id === part) ?? value?.sections[0];
  if (letters.length) return (
    <ToolPanel title="חקירת פונקציה" onClose={onClose}>
      {choice}
      {field("הפונקציה", examples)}
      <Choice label={letters.length > 1 ? "יש בפונקציה פרמטרים" : "יש בפונקציה פרמטר"} value={aim} onChange={setAim} options={[["study", "חקירה באותיות"], ["find", "מציאת הפרמטרים לפי נתונים"]]} />
      {aim === "study" ? (
        <>
          {!four && <Check label="גם נגזרת שנייה: פיתול וקעירות" value={second} onChange={setSecond} />}
          <LettersStudy board={board} latex={latex} second={second} />
        </>
      ) : <FindLetters board={board} latex={latex} setLatex={setLatex} investigate={(l) => { setLatex(l); setAim("study"); }} />}
    </ToolPanel>
  );
  return (
    <ToolPanel
      title="חקירת פונקציה"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!value} onClick={() => value && board.diagram(value.sketch)}>הוסף את הסקיצה</button>
          {value && <GraphButton board={board} seed={value.seed} slot="study">הוסף גרף</GraphButton>}
        </>
      }
    >
      {choice}
      {field("הפונקציה", examples)}
      {wave ? <p className="tool-hint">פונקציה טריגונומטרית חוקרים בתחום סופי.</p> : <Check label="בתחום סופי" value={ranged} onChange={setRanged} />}
      {within && (
        <div className="tool-row">
          <Field label="מ-" value={from} onChange={setFrom} width={90} />
          <Field label="עד" value={to} onChange={setTo} width={90} />
          <Choice label="הקצוות" value={closed ? "in" : "out"} onChange={(v) => setClosed(v === "in")} options={[["in", "כולל"], ["out", "לא כולל"]]} />
        </div>
      )}
      {!four && <Check label="גם נגזרת שנייה: פיתול וקעירות" value={second} onChange={setSecond} />}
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
          {shown.id === "extrema" && <OtherWay ways={ways} board={board} />}
          <Covered title="הסקיצה" skeletons={value.sketch} />
        </>
      )}
    </ToolPanel>
  );
}

const TABLE_SIZE = 20;

/** The CAS finds the exact values, so there can also be a letter with a value, and the answers come all at once. */
function QuickStudy({ board, onClose, selected, choice, onFunction }: Side) {
  const { latex, status, form } = useFunction(selected);
  useEffect(() => onFunction(latex), [latex, onFunction]);
  const four = useFourUnits();
  const found = status.kind === "done" ? status.result : null;
  const result = useMemo(() => (found && four ? { ...found, rows: found.rows.filter((x) => !SECOND.includes(x.id)), points: found.points.filter((p) => p.kind !== "inflection") } : found), [found, four]);
  const breaks = useMemo(() => (result ? discontinuities(result.f.expr, result.f.v, -50, 50).slice(0, 8) : []), [result]);

  return (
    <ToolPanel title="חקירת פונקציה" onClose={onClose}>
      {choice}
      {form("חקור את הפונקציה")}
      {result && (
        <>
          <section className="tool-section">
            <h3>הוספה ללוח</h3>
            <div className="tool-row">
              <button className="btn small" onClick={() => board.equation(latex)}>הפונקציה</button>
              <button className="btn small" onClick={() => board.paragraph(result.rows.map((r, i) => `${i + 1}. ${r.question}`).join("\n"))}>כל השאלות</button>
              <button className="btn small" onClick={() => board.equation(signTableLatex(result, { filled: false }), TABLE_SIZE)}>טבלה ריקה</button>
              <button className="btn small" onClick={() => board.equation(signTableLatex(result), TABLE_SIZE)}>טבלה מלאה</button>
              <GraphButton board={board} slot="marks" seed={graphSeed(result)}>גרף עם הנקודות</GraphButton>
              <GraphButton board={board} slot="plain" seed={graphSeed(result, { marks: false })}>גרף בלי הנקודות</GraphButton>
            </div>
          </section>
          <AnswerList title="שלבי החקירה" answers={result.rows} board={board} resetKey={result} />
          {!four && breaks.length > 0 && (
            <details className="tool-details">
              <summary>מיון נקודות אי-רציפות</summary>
              <AnswerList title="סוגי אי-הרציפות" answers={breaks.map((d, i) => ({ id: String(i), title: `נקודה ${i + 1}`, answer: describe(d), verified: d.kind !== "unknown" }))} board={board} resetKey={result} />
            </details>
          )}
        </>
      )}
    </ToolPanel>
  );
}
