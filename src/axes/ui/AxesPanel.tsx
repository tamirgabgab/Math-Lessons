import { useMemo, useState } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Field, Problem, SimPreview, useKept } from "../../draw/ui";
import { svgToDataURL } from "../../math/latexToSvg";
import { MathInput } from "../../math/MathInput";
import { compile } from "../../sim/plane";
import { Icon } from "../../ui/icons";
import { ToolPanel } from "../../ui/ToolPanel";
import { COLORS, FIRST, MOST, previewPicture, readAxes, written, type AxesConfig } from "../axes";

const READY: [string, Partial<AxesConfig>][] = [
  ["רגילה", { left: "-6", right: "6", bottom: "-5", top: "5", stepX: "1", stepY: "1", equal: true }],
  ["רביע ראשון", { left: "0", right: "10", bottom: "0", top: "8", stepX: "1", stepY: "1", equal: true }],
  ["טריגונומטרית", { left: "-2π", right: "2π", bottom: "-3", top: "3", stepX: "π/2", stepY: "1", equal: false }],
  ["גדולה", { left: "-20", right: "20", bottom: "-20", top: "20", stepX: "5", stepY: "5", equal: false }],
];

export function AxesPanel({ board, onClose, selected, editing }: ToolProps) {
  const [mine] = useState(() => (!editing && selected && !attempt(() => compile(selected)).error ? selected : null));
  const [kept, setKept] = useKept<AxesConfig>(editing ? "axes.edited" : "axes.new", FIRST);
  const [started, setStarted] = useState(false);
  // an equation that was selected on the board is the function under the cover
  const config = mine && !started ? { ...kept, functions: [mine] } : kept;
  const change = (patch: Partial<AxesConfig>) => {
    setStarted(true);
    setKept({ ...config, ...patch });
  };
  const [peek, setPeek] = useState(false);
  const { value, error } = useMemo(() => attempt(() => readAxes(config)), [config]);
  const picture = useMemo(() => value && svgToDataURL(previewPicture(value, peek).svg), [value, peek]);
  const functions = config.functions.length ? config.functions : [""];
  const field = (key: "left" | "right" | "bottom" | "top" | "stepX" | "stepY", label: string, hint?: string) => <Field label={label} value={config[key]} onChange={(v) => change({ [key]: v })} width={92} hint={hint} />;
  return (
    <ToolPanel title="מערכת צירים ריקה" onClose={onClose} footer={<button className="btn primary" disabled={!value} onClick={() => board.axes(config)}>{editing ? "עדכן את הצירים" : "הוסף צירים"}</button>}>
      <div className="chips" role="group" aria-label="מערכות מוכנות">
        {READY.map(([name, patch]) => <button key={name} type="button" className="chip-btn" onClick={() => change(patch)}>{name}</button>)}
      </div>
      <div className="tool-row">{field("left", "ציר x, מ-")}{field("right", "עד")}{field("stepX", "שנתות כל", "לבד")}</div>
      <div className="tool-row">{field("bottom", "ציר y, מ-")}{field("top", "עד")}{field("stepY", "שנתות כל", "לבד")}</div>
      <div className="tool-row">
        <Check label="רשת" value={config.grid} onChange={(grid) => change({ grid })} />
        <Check label="מספרים" value={config.numbers} onChange={(numbers) => change({ numbers })} />
        <Check label="קנה מידה שווה" value={config.equal} onChange={(equal) => change({ equal })} />
      </div>
      <div className="tool-section">
        <h3>הפונקציה, מוסתרת עד שלוחצים</h3>
        {functions.map((f, i) => (
          <div key={i} className="graph-row">
            <span className="pen-dot" style={{ background: COLORS[i] }} />
            <MathInput label={`פונקציה ${i + 1}`} value={f} onChange={(latex) => change({ functions: functions.map((x, k) => (k === i ? latex : x)) })} />
            {functions.length > 1 && <button className="icon-btn small" onClick={() => change({ functions: functions.filter((_, k) => k !== i) })} title="מחק את השורה" aria-label={`מחק את פונקציה ${i + 1}`}><Icon name="trash" size={15} /></button>}
          </div>
        ))}
        {functions.length < MOST && <button className="btn small self-start" onClick={() => change({ functions: [...functions, ""] })}><Icon name="plus" size={14} /> עוד פונקציה</button>}
        <p className="tool-hint">אפשר להשאיר ריק. על הלוח משרטטים על הצירים בעט, ואז "הצג את הגרף" שם את הגרף המדויק מעל השרטוט. המחק מוחק רק את מה ששורטט ביד.</p>
      </div>
      {error && <Problem text={error} />}
      {picture && <SimPreview src={picture} alt="תצוגה מקדימה: מערכת צירים" add={!editing && (() => board.axes(config))} />}
      {value && written(config).length > 0 && <Check label="הצג גם את הפונקציות, רק כאן" value={peek} onChange={setPeek} />}
    </ToolPanel>
  );
}
