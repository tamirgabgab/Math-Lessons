import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Preview, Problem as Warning, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { ParaView } from "../../para/ParaView";
import { stateOf } from "../../sim/wordMotion";
import { ToolPanel } from "../../ui/ToolPanel";
import { COLUMNS, HEADERS, LETTERS, solveProblem, type Drawing, type Problem, type Row, type Subject } from "../model";
import { COMMON, TEMPLATES } from "../templates";
import { drawProblem } from "../track";

const DRAWINGS: Record<Subject, [Drawing, string][]> = {
  motion: [["toward", "זה לקראת זה"], ["same", "אותו כיוון"], ["back", "הלוך וחזור"], ["chain", "קטעים אחד אחרי השני"], ["corner", "כיוונים מאונכים"]],
  work: [["job", "חלקי העבודה"]],
  percent: [["percent", "לפני ואחרי"]],
  trade: [["trade", "מחיר, כמות וסכום"]],
  mixture: [["jars", "כלים"]],
  area: [["rects", "מלבנים"]],
};
const TIPS: Record<Subject, string> = {
  motion: "זמן אפשר לכתוב גם כך: 1:20.",
  work: "זמן אפשר לכתוב גם כך: 1:20.",
  percent: "המקדם של עלייה ב-20% הוא 1.2, של ירידה ב-20% הוא 0.8, ושל עלייה ב-x אחוזים 1+x/100.",
  trade: "מחיר אחרי רווח של 20% הוא 1.2x.",
  mixture: "ריכוז כותבים 0.3 או 30%. למים הריכוז הוא 0. השורה האחרונה היא התערובת.",
  area: "אורך כפול רוחב הוא השטח. היקף או אלכסון כותבים במשוואה.",
};
const fresh = ({ subject, rows, relations, x, y, drawing }: Problem): Problem => ({ subject, rows, relations, x, y, drawing });
const same = (a: Problem, b: Problem) => JSON.stringify(fresh(a)) === JSON.stringify(fresh(b));

export function WordsPanel({ board, onClose, editing }: ToolProps) {
  const [p, setP] = useKept<Problem>("words.problem", fresh(TEMPLATES[0]));
  const change = (part: Partial<Problem>) => setP({ ...p, ...part });
  const setRow = (i: number, part: Partial<Row>) => change({ rows: p.rows.map((r, j) => (j === i ? { ...r, ...part } : r)) });
  const template = TEMPLATES.find((t) => same(t, p));
  const figure = useMemo(() => drawProblem(p), [p]);
  const { value, error } = useMemo(() => attempt(() => solveProblem(p)), [p]);
  const names = HEADERS[p.subject];
  const own = LETTERS[p.subject];
  const two = [...p.rows.flatMap((r) => [r.rate, r.time, r.amount]), ...p.relations].some((s) => s.includes("y"));
  return (
    <ToolPanel
      title="בעיות מילוליות"
      onClose={onClose}
      footer={<>
        <button className="btn primary" onClick={() => board.diagram(figure)}>{editing ? "עדכן את הסרטוט" : "הוסף את הסרטוט"}</button>
        {p.subject === "motion" && value?.values && <button className="btn" title="הבעיה הזאת רצה על הכביש, עם גרף מכוסה ועם ניחוש של x" onClick={() => board.simulation("word-motion", stateOf(p))}>הוסף כהדמיה</button>}
      </>}
    >
      <Choice label="הנושא" value={p.subject} onChange={(subject) => { if (subject !== p.subject) setP(fresh(TEMPLATES.find((t) => t.subject === subject)!)); }} options={[["motion", "תנועה"], ["work", "הספק"], ["percent", "אחוזים"], ["trade", "קנייה ומכירה"], ["mixture", "תערובות"], ["area", "גאומטריה"]]} />
      <div className="tool-row">
        <span className="muted small">מתחילים מ:</span>
        {TEMPLATES.filter((t) => t.subject === p.subject).map((t) => <button key={t.id} type="button" className={`chip-btn ${t === template ? "on" : ""}`} aria-pressed={t === template} onClick={() => setP(fresh(t))}>{t.title}</button>)}
      </div>
      {template && (
        <section className="tool-section" aria-label="השאלה">
          <ParaView source={template.story} fontSize={14} />
          <div className="tool-row"><button className="btn small" onClick={() => board.paragraph(template.story)}>הוסף את השאלה</button></div>
        </section>
      )}
      <section className="tool-section" aria-label="הטבלה">
        <h3>הטבלה</h3>
        <p className="tool-hint">בכל שורה ממלאים שניים מתוך שלושה, ומסמנים ב-x את מה שמחפשים. התא הריק מחושב לבד. {TIPS[p.subject]}</p>
        <table className="table-editor">
          <thead><tr><th></th>{COLUMNS.map((c) => <th key={c}>{names[c]} <bdi>{own[c]}</bdi></th>)}<th></th></tr></thead>
          <tbody>
            {p.rows.map((row, i) => (
              <tr key={i}>
                <td><input dir="auto" aria-label={`שם שורה ${i + 1}`} value={row.name} onChange={(e) => setRow(i, { name: e.target.value })} /></td>
                {COLUMNS.map((c) => <td key={c}><input dir="ltr" aria-label={`${names[c]}, שורה ${i + 1}`} value={row[c]} spellCheck={false} onChange={(e) => setRow(i, { [c]: e.target.value })} /></td>)}
                <td>{p.rows.length > 1 && <button type="button" className="icon-btn small" aria-label={`מחק את שורה ${i + 1}`} title="מחק שורה" onClick={() => change({ rows: p.rows.filter((_, j) => j !== i) })}>×</button>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {p.rows.length < 4 && <div className="tool-row"><button type="button" className="btn small" onClick={() => change({ rows: [...p.rows, { name: `שורה ${p.rows.length + 1}`, rate: "", time: "", amount: "" }] })}>הוסף שורה</button></div>}
      </section>
      <section className="tool-section" aria-label="המשוואה">
        <h3>המשוואה</h3>
        <p className="tool-hint">המשפט בשאלה שעוד לא השתמשנו בו. המספר הוא מספר השורה: <bdi>{own.amount}1</bdi> הוא התא של {names.amount} בשורה הראשונה.</p>
        <Field label={two ? "משוואה ראשונה" : "משוואה"} value={p.relations[0] ?? ""} onChange={(s) => change({ relations: [s, ...p.relations.slice(1)] })} width="100%" />
        {(two || p.relations.length > 1) && <Field label="משוואה שנייה" value={p.relations[1] ?? ""} onChange={(s) => change({ relations: s.trim() || two ? [p.relations[0] ?? "", s] : [p.relations[0] ?? ""] })} width="100%" />}
        <div className="chips">{COMMON[p.subject].map(([name, relation]) => <button key={name} type="button" className="chip-btn" onClick={() => change({ relations: [relation, ...p.relations.slice(1)] })}>{name}</button>)}</div>
      </section>
      <Field label="מה זה x" value={p.x} onChange={(x) => change({ x })} width="100%" dir="auto" />
      {two && <Field label="מה זה y" value={p.y} onChange={(y) => change({ y })} width="100%" dir="auto" />}
      {error && <Warning text={error} />}
      {value && (
        <>
          {!value.verified && <Warning text="הבדיקה המספרית לא אישרה את התוצאה. לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.steps} board={board} explained />
          {value.note && <p className="tool-hint">{value.note}</p>}
        </>
      )}
      {p.subject === "motion" && <Pick label="הסרטוט" value={p.drawing} onChange={(drawing) => change({ drawing })} options={DRAWINGS.motion} />}
      <Preview skeletons={figure} />
    </ToolPanel>
  );
}
