import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { bound, need } from "../../draw/nice";
import { attempt, Choice, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { jointDensity, jointTable } from "../joint";
import { readIn } from "../read";
import { readSide } from "../region";
import { ConditioningSection, type ConditioningMode } from "./ConditioningSection";

const r = String.raw;
const read = (latex: string) => readIn(latex, ["x", "y"], "parameters");
const EXAMPLES = [
  ["משולש", "2", "y", "0", "1", "0", "y"],
  ["מצא את c", "cxy", "x", "0", "1", "0", "x"],
  ["מלבן", "x+y", "x", "0", "1", "0", "1"],
  ["אינסופי", r`e^{-y}`, "x", "0", "∞", "x", "∞"],
] as const;

export function JointPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"table" | "density" | ConditioningMode>("joint.mode", "density");
  const [xs, setXs] = useKept("joint.xs", ["0", "1"]);
  const [ys, setYs] = useKept("joint.ys", ["0", "1", "2"]);
  const [cells, setCells] = useKept<string[][]>("joint.cells", [["1/8", "1/4", "1/8"], ["1/4", "1/8", ""]]);
  const [f, field, setF] = useFormula("joint.f", "2", selected, read);
  const [outer, setOuter] = useKept<"x" | "y">("joint.outer", "y");
  const [a, setA] = useKept("joint.a", "0");
  const [b, setB] = useKept("joint.b", "1");
  const [low, setLow] = useKept("joint.low", "0");
  const [high, setHigh] = useKept("joint.high", "y");
  const inner = outer === "x" ? "y" : "x";

  const pair = mode === "table" || mode === "density";

  const { value, error } = useMemo(() => attempt(() => {
    if (!pair) return null;
    if (mode === "table") {
      return jointTable({
        xs: xs.map((v) => need(v, "ערך של X")),
        ys: ys.map((v) => need(v, "ערך של Y")),
        p: xs.map((_, i) => ys.map((_, j) => ((cells[i]?.[j] ?? "").trim() ? need(cells[i][j], "ההסתברות") : null))),
        fractions: cells.some((row) => row.some((c) => c.includes("/"))),
      });
    }
    const { e, parameters } = read(f);
    if (parameters.length > 1) throw new Error("מותרת אות אחת מלבד x ו-y, והיא הקבוע שהכלי ימצא");
    return jointDensity(e, { outer, a: bound(a, `תחילת הטווח של ${outer}`), b: bound(b, `סוף הטווח של ${outer}`), low: readSide(low, "הגבול התחתון", outer), high: readSide(high, "הגבול העליון", outer) }, parameters[0] ?? null);
  }), [mode, xs, ys, cells, f, outer, a, b, low, high]);

  const setAt = (list: string[], i: number, v: string) => list.map((x, j) => (j === i ? v : x));
  const setCell = (i: number, j: number, v: string) => setCells(xs.map((_, p) => ys.map((_, q) => (p === i && q === j ? v : cells[p]?.[q] ?? ""))));
  const resize = (list: string[], set: (v: string[]) => void, by: 1 | -1) => set(by > 0 ? [...list, String(list.length)] : list.slice(0, -1));
  const size = (name: string, list: string[], set: (v: string[]) => void) => (
    <>
      <button type="button" className="btn small" disabled={list.length >= 5} onClick={() => resize(list, set, 1)}>הוסף ערך ל-{name}</button>
      <button type="button" className="btn small" disabled={list.length <= 1} onClick={() => resize(list, set, -1)}>הסר ערך מ-{name}</button>
    </>
  );

  return (
    <ToolPanel title="מעבדה דו-ממדית" onClose={onClose}>
      <Pick
        label="מה נתון"
        value={mode}
        onChange={setMode}
        options={[["density", "שני משתנים רציפים: צפיפות ותחום"], ["table", "שני משתנים בדידים: טבלה"], ["sum", "סכום של מספר מקרי של מחוברים"], ["stages", "ניסוי בשני שלבים"], ["first", "תהליך שחוזר על עצמו: התניה בצעד הראשון"]]}
      />
      {!pair ? <ConditioningSection mode={mode} board={board} /> : mode === "table" ? (
        <>
          <table className="table-editor" dir="ltr">
            <thead>
              <tr><th>X \ Y</th>{ys.map((v, j) => <th key={j}><input aria-label={`ערך ${j + 1} של Y`} value={v} onChange={(e) => setYs(setAt(ys, j, e.target.value))} /></th>)}</tr>
            </thead>
            <tbody>
              {xs.map((v, i) => (
                <tr key={i}>
                  <th><input aria-label={`ערך ${i + 1} של X`} value={v} onChange={(e) => setXs(setAt(xs, i, e.target.value))} /></th>
                  {ys.map((_, j) => <td key={j}><input aria-label={`הסתברות בשורה ${i + 1}, עמודה ${j + 1}`} value={cells[i]?.[j] ?? ""} onChange={(e) => setCell(i, j, e.target.value)} /></td>)}
                </tr>
              ))}
            </tbody>
          </table>
          <div className="tool-row">{size("X", xs, setXs)}{size("Y", ys, setYs)}</div>
          <p className="tool-hint">תא אחד יכול להישאר ריק, והוא יושלם כך שהסכום יהיה 1.</p>
        </>
      ) : (
        <>
          {field("הצפיפות f(x, y)")}
          <div className="tool-row">
            <span className="muted small">דוגמאות:</span>
            {EXAMPLES.map(([name, density, o, from, to, l, h]) => <button key={name} type="button" className="chip-btn" onClick={() => { setF(density); setOuter(o); setA(from); setB(to); setLow(l); setHigh(h); }}>{name}</button>)}
          </div>
          <Choice label="למי יש גבולות מספריים" value={outer} onChange={setOuter} options={[["x", "ל-x"], ["y", "ל-y"]]} />
          <div className="tool-row">
            <Field label={`${outer} מ-`} value={a} onChange={setA} width={90} />
            <Field label="עד" value={b} onChange={setB} width={90} />
          </div>
          <div className="tool-row">
            <Field label={`${inner} מ- (אפשר לפי ${outer})`} value={low} onChange={setLow} width={160} />
            <Field label="עד" value={high} onChange={setHigh} width={160} />
          </div>
        </>
      )}
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={value.picture} />
          {mode === "density" && <p className="tool-hint">כל קו צבעוני הוא סדר אינטגרציה אחד: באדום {outer} קבוע, בירוק {inner} קבוע.</p>}
          <button className="btn small self-start" onClick={() => board.diagram(value.picture)}>{mode === "density" ? "הוסף את ציור התחום" : "הוסף טבלה עם שוליות"}</button>
          <AnswerList title="תשובות" answers={value.answers} board={board} resetKey={value} />
        </>
      )}
    </ToolPanel>
  );
}
