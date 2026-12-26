import { useContext, useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { evaluate } from "../../investigate/expr";
import { ProfileContext } from "../../profiles/scope";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { drawRegion, seedOf } from "../picture";
import { fromBoard, readGoal, readRegion } from "../read";
import { regionOf } from "../shape";
import { describeRegion, extremes, limits } from "../solve";

type Task = "describe" | "extremes" | "limits";
const TASKS: [Task, string][] = [["describe", "שרטוט ופינות"], ["extremes", "מקסימום ומינימום של ax+by"], ["limits", "גבולות לאינטגרל כפול"]];
/** Name, question, inequalities, ax + by, f. */
const EXAMPLES: [string, Task, string, string, string][] = [
  ["מצולע", "describe", "x+2y≤8; 3x+y≤9; x≥0; y≥0", "", ""],
  ["ישר ופרבולה", "describe", "x+2y≤4; y≥x²", "", ""],
  ["מקסימום בפינה", "extremes", "x+2y≤8; 3x+y≤9; x≥0; y≥0", "3x+4y", ""],
  ["מקסימום בהשקה", "extremes", "x²+y²≤9; y≥0", "x+y", ""],
  ["תחום לא חסום", "extremes", "x+y≥2; x≥0; y≥0", "x+3y", ""],
  ["גבולות", "limits", "y≥x²; y≤x+2", "", ""],
  ["אינטגרל על תחום", "limits", "y≤√x; y≥0; x≤4", "", "xy"],
];

export function RegionPanel({ board, onClose, selected }: ToolProps) {
  const own = useMemo(() => fromBoard(selected), []);
  const [rows, setRows] = useKept<string[]>("region.rows", EXAMPLES[0][2].split("; "), own ?? undefined);
  const [kept, setTask] = useKept<Task>("region.task", "describe");
  const [goal, setGoal] = useKept("region.goal", "3x+4y");
  const [f, setF] = useKept("region.f", "");
  // double integrals are not a part of Bagrut
  const bagrut = useContext(ProfileContext) === "u5";
  const task = bagrut && kept === "limits" ? "describe" : kept;

  const region = useMemo(() => attempt(() => regionOf(readRegion(rows))), [rows]);
  const target = useMemo(() => attempt(() => (task === "extremes" ? readGoal(goal) : null)), [task, goal]);
  const answer = useMemo(() => attempt(() => {
    const r = region.value;
    if (!r || target.error) return null;
    return task === "describe" ? describeRegion(r) : task === "extremes" ? extremes(r, target.value!) : limits(r, f);
  }), [region, target, task, f]);
  const a = answer.value;
  const r = region.value;
  const g = target.value;
  const picture = useMemo(() => (a && r ? drawRegion(r, a, g ? { ...g, levels: [a.max, a.min].filter((v): v is number => v !== undefined) } : undefined) : null), [a, r, g]);
  const seed = useMemo(() => (a && r ? seedOf(r, g ? { ...g, max: a.max, min: a.min } : undefined) : null), [a, r, g]);
  const error = region.error ?? target.error ?? answer.error;
  const set = (i: number, v: string) => setRows(rows.map((x, j) => (j === i ? v : x)));
  const middle = r?.inner && g ? evaluate(g.e, { x: r.inner[0], y: r.inner[1] }) : 0;

  return (
    <ToolPanel
      title="תחום במישור"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!picture} onClick={() => picture && board.diagram(picture)}>הוסף את השרטוט</button>
          {seed && <GraphButton board={board} seed={seed} slot="region">הוסף גרף</GraphButton>}
        </>
      }
    >
      <Pick label="השאלה" value={task} onChange={setTask} options={bagrut ? TASKS.slice(0, 2) : TASKS} />
      <div className="tool-section" role="group" aria-label="אי־השוויונות">
        {rows.map((row, i) => (
          <div key={i} className="tool-row">
            <Field label={`אי־שוויון ${i + 1}`} value={row} onChange={(v) => set(i, v)} width="auto" />
            {rows.length > 1 && <button type="button" className="btn small" aria-label={`מחק את אי־שוויון ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button>}
          </div>
        ))}
        <div className="tool-row">
          {rows.length < 8 && <button type="button" className="btn small" onClick={() => setRows([...rows, ""])}>עוד אי־שוויון</button>}
          <span className="muted small">אפשר לכתוב &lt;= במקום ≤, וגם <bdi dir="ltr">0≤x≤3</bdi></span>
        </div>
      </div>
      {task === "extremes" && <Field label="הביטוי ax+by" value={goal} onChange={setGoal} hint="למשל 3x+4y" />}
      {task === "limits" && <Field label="הפונקציה f(x, y), לא חובה" value={f} onChange={setF} hint="ריק: רק הגבולות והשטח" />}
      <Examples list={bagrut ? EXAMPLES.filter((e) => e[1] !== "limits") : EXAMPLES} use={(t, list, p, h) => { setTask(t); setRows(list.split("; ")); if (p) setGoal(p); setF(h); }} />
      {error && <Problem text={error} />}
      {a && <Solution answer={a} board={board} />}
      {a && g && (
        <button className="btn small self-start" onClick={() => board.simulation("objective", { rows: rows.filter((x) => x.trim()).join("; "), goal, k: Number(middle.toPrecision(3)) })}>הוסף הדמיה: הישר זז מעל התחום</button>
      )}
      {picture && <Covered title="השרטוט" skeletons={picture} />}
    </ToolPanel>
  );
}
