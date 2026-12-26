import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Field, Pick, Preview, Problem, useKept } from "../../draw/ui";
import { need } from "../../draw/nice";
import { Solution } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { drawAnswer } from "../figure";
import { calculate, complexRoots, solveComplex } from "../solve";

const r = String.raw;
type Mode = "value" | "roots" | "equation" | "locus";

const works = (run: () => unknown) => { try { run(); return true; } catch { return false; } };
/** What to do with the equation that is selected on the board. "z = (1+i)^8" is a number to calculate. */
const modeOf = (latex: string): Mode | null =>
  works(() => calculate(latex)) ? "value" : !works(() => solveComplex(latex)) ? null : solveComplex(latex).figure ? "locus" : "equation";

export function ComplexPanel({ board, onClose, selected: chosen }: ToolProps) {
  const selected = chosen?.replace(/^\s*z(_\{?\w\}?)?\s*=(?!.*z)/, "");
  const [mode, setMode] = useKept<Mode>("cx.mode", "value", selected ? modeOf(selected) : null);
  const [value, valueField] = useFormula("cx.value", "(1+i)^{8}", mode === "value" ? selected : undefined, calculate);
  const [number, numberField, setNumber] = useFormula("cx.number", "-8", undefined, () => {});
  const [order, setOrder] = useKept("cx.order", "3");
  const [equation, equationField] = useFormula("cx.equation", "z^2+2z+5=0", mode === "equation" ? selected : undefined, solveComplex);
  const [locus, locusField] = useFormula("cx.locus", r`\left|z-2i\right|=3`, mode === "locus" ? selected : undefined, solveComplex);
  const { value: answer, error } = useMemo(() => attempt(() => {
    if (mode === "value") return calculate(value);
    if (mode === "roots") return complexRoots(number, need(order, "סדר השורש"));
    return solveComplex(mode === "equation" ? equation : locus);
  }), [mode, value, number, order, equation, locus]);
  const drawing = useMemo(() => answer && drawAnswer(answer), [answer]);
  return (
    <ToolPanel title="מרוכבים בצעדים" onClose={onClose} footer={drawing && <button className="btn primary" onClick={() => board.diagram(drawing)}>הוסף את הציור</button>}>
      <Pick label="מה עושים" value={mode} onChange={setMode} options={[["value", "חישוב והצגה קוטבית"], ["roots", "שורשים של מספר מרוכב"], ["equation", "משוואה"], ["locus", "מקום גאומטרי"]]} />
      {mode === "value" && valueField("הביטוי", [["דה־מואבר", "(1+i)^{8}"], ["חילוק", r`\frac{3+i}{1-2i}`], ["כפל קוטבי", r`2\operatorname{cis}\left(60^{\circ}\right)\cdot 3\operatorname{cis}\left(90^{\circ}\right)`], ["צמוד", r`\left(2+i\right)\left(1-3i\right)-\overline{4+i}`], ["חזקה של i", "i^{2027}"]])}
      {mode === "roots" && (
        <>
          {numberField("המספר שמוציאים ממנו שורש")}
          <div className="tool-row">
            <Field label="סדר השורש" value={order} onChange={setOrder} width={110} />
            {([["z³ = −8", "-8", "3"], ["z⁴ = −8+8√3i", r`-8+8\sqrt{3}i`, "4"], ["z⁶ = 1", "1", "6"]] as const).map(([name, w, n]) => (
              <button key={name} type="button" className="chip-btn" dir="ltr" onClick={() => { setNumber(w); setOrder(n); }}>{name}</button>
            ))}
          </div>
        </>
      )}
      {mode === "equation" && equationField("המשוואה", [["ריבועית", "z^2+2z+5=0"], ["מקדמים מרוכבים", r`z^2-\left(3+i\right)z+4+3i=0`], ["עם הצמוד", r`2z+3\overline{z}=5+4i`], ["עם ערך מוחלט", r`\left|z\right|+z=8+4i`], ["הצבה", "z^6-9z^3+8=0"]])}
      {mode === "locus" && locusField("התנאי", [["מעגל", r`\left|z-2i\right|=3`], ["אנך אמצעי", r`\left|z-2\right|=\left|z+4i\right|`], ["יחס מרחקים", r`\left|z-6\right|=2\left|z\right|`], ["אליפסה", r`\left|z-3\right|+\left|z+3\right|=10`]])}
      {error && <Problem text={error} />}
      {answer && <Solution answer={answer} board={board}>{drawing && <Preview skeletons={drawing} />}</Solution>}
    </ToolPanel>
  );
}
