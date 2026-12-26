import { useContext, useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { StepList } from "../../linalg/ui/parts";
import { MathInput } from "../../math/MathInput";
import { MathView } from "../../math/MathView";
import { ParaView } from "../../para/ParaView";
import { ProfileContext } from "../../profiles/scope";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { findLetters, type Goal } from "../find";
import { investigate, type Section } from "../investigate";
import { joinRows, looksPiecewise, readPiecewise, rowsOf, typed, write } from "../read";
import { continuity, differentiability, type How } from "../smooth";

const r = String.raw;
type Task = "continuity" | "smooth" | "find" | "investigate";
type Rows = [string, string][];
const TASKS: [Task, string][] = [["continuity", "רציפות"], ["smooth", "גזירות והנגזרת"], ["find", "מציאת a ו-b"], ["investigate", "חקירה מלאה"]];
const EXAMPLES: [string, Task, Rows][] = [
  ["רציפות", "continuity", [["x^2+1", "x≤1"], ["3-x", "x>1"]]],
  ["חור עם ערך", "continuity", [[r`\frac{x^2-4}{x-2}`, "x≠2"], ["5", "x=2"]]],
  ["sin x/x", "smooth", [[r`\frac{\sin x}{x}`, "x≠0"], ["1", "x=0"]]],
  ["גזירות", "smooth", [["x^2", "x<1"], ["2x-1", "x≥1"]]],
  ["a ו-b", "find", [["ax+b", "x<1"], ["x^2", "x≥1"]]],
  ["שלושה תחומים", "find", [["-2", "x≤-1"], ["ax+b", "-1<x<3"], ["6", "x≥3"]]],
  ["חקירה", "investigate", [["x^2-4x", "x<3"], ["x-6", "x≥3"]]],
  ["עם אסימפטוטות", "investigate", [[r`\frac{x^2}{x+1}`, "x<1"], [r`\frac{\ln x}{x}`, "x≥1"]]],
];

/** An equation on the board, as rows that can be typed in. */
function fromSelected(latex: string | undefined): { head: string; rows: Rows } | null {
  if (!latex || !looksPiecewise(latex)) return null;
  try {
    readPiecewise(latex);
    const { head, rows } = rowsOf(latex);
    return { head, rows: rows.map(([f, c]): [string, string] => [f, typed(c)]) };
  } catch {
    return null;
  }
}

export function PiecewisePanel({ board, onClose, selected }: ToolProps) {
  const profile = useContext(ProfileContext);
  const start = useMemo(() => fromSelected(selected), []);
  const [head, setHead] = useKept("piecewise.head", "f(x)", start?.head);
  const [rows, setRows] = useKept<Rows>("piecewise.rows", EXAMPLES[0][2], start?.rows);
  const [task, setTask] = useKept<Task>("piecewise.task", "continuity");
  const [goal, setGoal] = useKept<Goal>("piecewise.goal", "smooth");
  const [more, setMore] = useKept("piecewise.more", "");
  // in Bagrut the derivatives of the two sides are compared, in calculus the definition is written
  const [how, setHow] = useKept<How>(`piecewise.how.${profile === "u5" ? "u5" : "calc"}`, profile === "u5" ? "sides" : "definition");
  const [second, setSecond] = useKept("piecewise.second", true);
  const [part, setPart] = useKept<Section["id"]>("piecewise.part", "domain");
  const kinds = profile !== "u5";

  const latex = joinRows(head, rows);
  const read = useMemo(() => attempt(() => readPiecewise(latex)), [latex]);
  const m = read.value;
  const letters = !!m?.letters.length;
  // letters have to be found before anything else
  const now: Task = letters ? "find" : task === "find" ? "continuity" : task;

  const answer = useMemo(() => attempt(() => (!m || now === "investigate" ? null : now === "find" ? findLetters(m, goal, more) : now === "continuity" ? continuity(m, kinds) : differentiability(m, how, kinds))), [m, now, goal, more, how, kinds]);
  const functions = useMemo(() => (m && now === "find" ? findOrNone(() => findLetters(m, goal, more).functions) : []), [m, now, goal, more]);
  const whole = useMemo(() => attempt(() => {
    const f = now === "find" ? functions[0] && readPiecewise(functions[0]) : m;
    return f ? investigate(f, how, second, kinds) : null;
  }), [m, now, functions, how, second, kinds]);
  const study = now === "investigate" ? whole.value : null;
  const shown = study?.sections.find((s) => s.id === part) ?? study?.sections[0];
  const error = read.error ?? (now === "investigate" ? whole.error : answer.error);

  const change = (i: number, k: 0 | 1, value: string) => setRows(rows.map((x, n): [string, string] => (n === i ? (k ? [x[0], value] : [value, x[1]]) : x)));
  const load = (l: string, next: Task) => {
    const f = fromSelected(l);
    if (!f) return;
    setRows(f.rows);
    setTask(next);
  };

  return (
    <ToolPanel
      title="פונקציה מפוצלת"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!whole.value} onClick={() => whole.value && board.diagram(whole.value.sketch)}>הוסף את הסקיצה</button>
          {whole.value && <GraphButton board={board} seed={whole.value.seed} slot="piecewise">הוסף גרף</GraphButton>}
        </>
      }
    >
      <section className="tool-section" aria-label="הפונקציה">
        <h3>הפונקציה</h3>
        {rows.map(([f, c], i) => (
          <div key={i} className="piece-row">
            <div className="field">
              <span>כלל {i + 1}</span>
              <MathInput label={`כלל ${i + 1}`} value={f} onChange={(l) => change(i, 0, l)} />
            </div>
            <Field label="כאשר" value={c} onChange={(l) => change(i, 1, l)} width={96} dir="auto" />
            {rows.length > 2 && <button className="btn small" aria-label={`הסר את כלל ${i + 1}`} onClick={() => setRows(rows.filter((_, n) => n !== i))}>✕</button>}
          </div>
        ))}
        <div className="tool-row">
          {rows.length < 5 && <button className="btn small" onClick={() => setRows([...rows, ["", ""]])}>הוסף כלל</button>}
          {m && <button className="btn small" onClick={() => board.equation(write(m))}>הוסף את הפונקציה</button>}
        </div>
        <p className="tool-hint">תחום כותבים כמו <bdi dir="ltr">x&lt;1</bdi>, <bdi dir="ltr">0&lt;=x&lt;3</bdi>, <bdi dir="ltr">x≠2</bdi> (אפשר גם <bdi dir="ltr">x!=2</bdi>) או "אחרת". אפשר להשאיר עד ארבע אותיות, כמו a ו-b, ולמצוא אותן.</p>
      </section>
      <Examples list={EXAMPLES} use={(t, list) => { setHead("f(x)"); setTask(t); setRows(list); if (t === "find") setGoal(list.length > 2 ? "continuous" : "smooth"); setMore(""); }} />
      {m && error && <MathView latex={write(m)} fontSize={15} />}
      {letters ? (
        <>
          <Choice label="מוצאים את האותיות כך שהפונקציה" value={goal} onChange={setGoal} options={[["continuous", "רציפה"], ["smooth", "גזירה (וגם רציפה)"]]} />
          <Field label="תנאים נוספים (לא חובה)" value={more} onChange={setMore} hint="למשל f(2)=5, f'(3)=0" />
        </>
      ) : <Pick label="השאלה" value={now} onChange={setTask} options={TASKS.filter(([t]) => t !== "find")} />}
      {(now === "smooth" || now === "investigate") && <Choice label="גזירות בנקודת התפר" value={how} onChange={setHow} options={[["sides", "השוואת הנגזרות"], ["definition", "לפי ההגדרה"]]} />}
      {now === "investigate" && <Check label="גם נגזרת שנייה: פיתול וקעירות" value={second} onChange={setSecond} />}
      {error && <Problem text={error} />}
      {answer.value && <Solution answer={answer.value} board={board} />}
      {now === "find" && functions.length > 0 && (
        <div className="tool-row">
          {functions.map((f, i) => <button key={f} className="btn" onClick={() => load(f, "investigate")}>חקור את הפונקציה{functions.length > 1 ? ` ה${i ? "שנייה" : "ראשונה"}` : " שהתקבלה"}</button>)}
        </div>
      )}
      {study && shown && (
        <>
          <section className="tool-section" aria-label="השאלה">
            <ParaView source={study.question} fontSize={14} />
            <div className="tool-row"><button className="btn small" onClick={() => void board.paragraph(study.question)}>הוסף את השאלה</button></div>
          </section>
          <Pick label="הסעיף" value={shown.id} onChange={setPart} options={study.sections.map((s) => [s.id, s.title] as [Section["id"], string])} />
          {!shown.verified && <Problem text="הבדיקה המספרית לא אישרה את הסעיף הזה. לא אומת, בדוק ידנית." />}
          <StepList key={shown.id} title={shown.title} steps={shown.steps} board={board} explained />
        </>
      )}
      {whole.value && <Covered title="הסקיצה" skeletons={whole.value.sketch} />}
    </ToolPanel>
  );
}
const findOrNone = (run: () => string[]): string[] => { try { return run(); } catch { return []; } };
