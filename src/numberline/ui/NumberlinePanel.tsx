import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Problem, SimPreview, useKept } from "../../draw/ui";
import { svgToDataURL } from "../../math/latexToSvg";
import { MathInput } from "../../math/MathInput";
import { answersHidden } from "../../settings";
import { ALL, simPicture } from "../../sim";
import { numberlineState } from "../../sim/numberline";
import { Icon } from "../../ui/icons";
import { ToolPanel } from "../../ui/ToolPanel";
import { combine, LIMIT, readAll, writeSet, type Mode } from "../ranges";

const r = String.raw;
const EXAMPLES: [string, string[], Mode][] = [
  ["וגם", [r`x^2-4\le 0`, "x>-1"], "and"],
  ["או", ["x^2>9", "2x-1<3"], "or"],
  ["תחום הגדרה", [r`f(x)=\frac{\sqrt{x+2}}{x-1}`], "and"],
  ["ערך מוחלט", [r`\left|x-1\right|<3`], "none"],
  ["אי־שוויון כפול", [r`-3<2x+1\le 7`], "none"],
  ["מערכת", [r`\begin{cases} 3x-2>4 \\ x^2-6x\le 0 \end{cases}`], "and"],
];

/** Lines that can start the tool: the equation that was selected on the board, when it's something that the tool reads. */
const fromBoard = (selected?: string) => (selected && !attempt(() => readAll([selected])).error ? [selected] : null);

export function NumberlinePanel({ board, onClose, selected, editing }: ToolProps) {
  const [start] = useState(() => (editing ? null : fromBoard(selected)));
  const [lines, setLines] = useKept<string[]>(editing ? "numberline.edited" : "numberline.lines", EXAMPLES[0][1], start);
  const [mode, setMode] = useKept<Mode>(editing ? "numberline.editedMode" : "numberline.mode", "and");
  const { value, error } = useMemo(() => attempt(() => readAll(lines)), [lines]);
  const state = useMemo(() => value && numberlineState(value.rows, value.v, value.rows.length > 1 || mode !== "or" ? mode : "and"), [value, mode]);
  const picture = useMemo(() => state && svgToDataURL(simPicture("numberline", state, answersHidden() ? [] : [ALL]).svg), [state]);
  const answer = value && writeSet(combine(value.rows, mode === "or" ? "or" : "and"), value.v);
  const set = (i: number, latex: string) => setLines(lines.map((x, k) => (k === i ? latex : x)));
  return (
    <ToolPanel
      title="ציר מספרים"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!state} onClick={() => state && board.simulation("numberline", state)}>{editing ? "עדכן את הציר" : "הוסף ציר"}</button>
          <button className="btn" disabled={!answer} title="מוסיף את התשובה כשורה של משוואה" onClick={() => answer && board.equation(answer)}>הוסף את התשובה</button>
        </>
      }
    >
      <div className="tool-section">
        <h3>התחומים, אחד בכל שורה</h3>
        {lines.map((line, i) => (
          <div key={i} className="graph-row">
            <MathInput label={`תחום ${i + 1}`} value={line} onChange={(latex) => set(i, latex)} />
            {lines.length > 1 && <button className="icon-btn small" onClick={() => setLines(lines.filter((_, k) => k !== i))} title="מחק את השורה" aria-label={`מחק את תחום ${i + 1}`}><Icon name="trash" size={15} /></button>}
          </div>
        ))}
        {lines.length < LIMIT && <button className="btn small self-start" onClick={() => setLines([...lines, ""])}><Icon name="plus" size={14} /> עוד תחום</button>}
        <p className="tool-hint">אי־שוויון, תנאי כמו x≠2, מערכת, או פונקציה: אז מצוירים התנאים של תחום ההגדרה.</p>
        <div className="tool-row">
          <span className="muted small">דוגמאות:</span>
          {EXAMPLES.map(([name, list, how]) => <button key={name} type="button" className="chip-btn" onClick={() => { setLines(list); setMode(how); }}>{name}</button>)}
        </div>
      </div>
      <Choice label="מה מסמנים" value={mode} onChange={setMode} options={[["and", "חיתוך (וגם)"], ["or", "איחוד (או)"], ["none", "רק את התחומים"]]} />
      {error && <Problem text={error} />}
      {picture && <SimPreview src={picture} alt="תצוגה מקדימה: ציר מספרים" add={!editing && (() => state && board.simulation("numberline", state))} />}
      <p className="tool-hint">על הלוח: גוררים קצה, ולחיצה על עיגול הופכת אותו ממלא לריק. החיתוך מוסתר עד שלוחצים עליו.</p>
    </ToolPanel>
  );
}
