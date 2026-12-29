import { useMemo } from "react";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Pick, Problem, useKept } from "../../draw/ui";
import { lineOf } from "../../fourier/read";
import { RowsEditor, type Row } from "../../fourier/ui/Rows";
import { MathInput } from "../../math/MathInput";
import { Examples, Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { readSeparation, solveSeparation, type Ends, type Kind } from "../separate";

const r = String.raw;
const ENDS: Record<Kind, [Ends, string][]> = {
  heat: [["zero", "שני הקצוות בטמפרטורה 0"], ["free", "שני הקצוות מבודדים"], ["zero-free", "שמאל בטמפרטורה 0, ימין מבודד"], ["free-zero", "שמאל מבודד, ימין בטמפרטורה 0"]],
  wave: [["zero", "שני הקצוות קשורים"], ["free", "שני הקצוות חופשיים"], ["zero-free", "שמאל קשור, ימין חופשי"], ["free-zero", "שמאל חופשי, ימין קשור"]],
};
const row = (f: string, to: string, from = "0"): Row => ({ f, from, to });
const EXAMPLES: Record<Kind, [string, Ends, Row[], string, string][]> = {
  heat: [
    ["מוט חם שקצותיו קרים", "zero", [row("1", "π")], "0", "1"],
    ["סכום של סינוסים", "zero", [row(r`3\sin(2\pi x)-\sin(5\pi x)`, "1")], "0", "k"],
    ["מוט מבודד", "free", [row("x", "2")], "0", "3"],
    ["קצה אחד מבודד", "zero-free", [row("x", "π")], "0", "1"],
    ["חצי מוט חם", "free", [row("1", "1"), row("0", "2", "1")], "0", "1"],
  ],
  wave: [
    ["מיתר פרוט", "zero", [row("x", "1"), row("2-x", "2", "1")], "0", "1"],
    ["פרבולה", "zero", [row(r`x(\pi-x)`, "π")], "0", "2"],
    ["מכה על המיתר", "zero", [row("0", "1")], "1", "c"],
    ["צליל אחד", "zero", [row(r`\sin(3x)`, "π")], r`\sin(x)`, "1"],
    ["קצה חופשי", "zero-free", [row("x", "2")], "0", "1"],
  ],
};

export function SeparationPanel({ board, onClose }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("sep.kind", "heat");
  const [ends, setEnds] = useKept<Ends>("sep.ends", "zero");
  const [rows, setRows] = useKept<Row[]>("sep.rows", EXAMPLES.heat[0][2]);
  const [g, setG] = useKept("sep.g", "0");
  const [rate, setRate] = useKept("sep.rate", "1");
  const { value, error } = useMemo(() => attempt(() => solveSeparation(readSeparation({ kind, ends, rows, g, rate }))), [kind, ends, rows, g, rate]);
  return (
    <ToolPanel title="הפרדת משתנים: חום וגלים" onClose={onClose}>
      <Choice<Kind> label="המשוואה" value={kind} onChange={setKind} options={[["heat", "חום"], ["wave", "גלים"]]} />
      <Examples list={EXAMPLES[kind]} use={(e: Ends, next: Row[], speed: string, k: string) => { setEnds(e); setRows(next); setG(speed); setRate(k); }} />
      <Pick<Ends> label="הקצוות" value={ends} onChange={setEnds} options={ENDS[kind]} />
      <Field label={kind === "heat" ? "המקדם k במשוואה uₜ = k·uₓₓ" : "המהירות c במשוואה uₜₜ = c²·uₓₓ"} value={rate} onChange={setRate} width={230} hint="מספר, או אות אחת שתישאר בפתרון" />
      <p className="tool-hint">{kind === "heat" ? "f(x) היא הטמפרטורה בהתחלה" : "f(x) היא צורת המיתר בהתחלה"}, מ-x = 0 עד הקצה הימני של הקטע האחרון.</p>
      <RowsEditor rows={rows} setRows={setRows} label="מספר הקטעים של f" />
      {kind === "wave" && <div className="field"><span>g(x), המהירות בהתחלה</span><MathInput label="המהירות בהתחלה" value={g} onChange={setG} /></div>}
      {error && <Problem text={error} />}
      {value && (
        <>
          <div className="tool-row">
            <button type="button" className="btn small" onClick={() => board.simulation(kind === "heat" ? "heat" : "string", { rows: lineOf(rows), ends, rate, ...(kind === "wave" ? { g } : {}) })}>{kind === "heat" ? "הדמיה: המוט לאורך הזמן" : "הדמיה: המיתר רוטט"}</button>
          </div>
          <Solution answer={value} board={board} />
        </>
      )}
    </ToolPanel>
  );
}
