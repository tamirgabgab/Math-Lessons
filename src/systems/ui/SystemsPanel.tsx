import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { isConstant, substitute, toLatex, variable, type Expr } from "../../investigate/expr";
import { phaseState } from "../../sim/phase";
import { INK } from "../../sim/svg";
import type { SimState } from "../../sim/types";
import { Solution, type Shown } from "../../steps/ui/Solution";
import { ToolPanel } from "../../ui/ToolPanel";
import { solveLinearSystem, WAYS, type Way } from "../linear";
import { equilibria } from "../nonlinear";
import { asLinear, readSystem } from "../read";

const r = String.raw;
type Kind = "linear" | "nonlinear";
const pair = (f: string, g: string, start = "") => r`\begin{cases}x'=${f}\\y'=${g}\end{cases}${start}`;
const EXAMPLES: Record<Kind, [string, string][]> = {
  linear: [
    ["ערכים ממשיים", pair("x+2y", "2x+y", r`,\ x(0)=3,\ y(0)=1`)],
    ["מרוכבים", pair("x-2y", "2x+y")],
    ["ערך כפול", pair("3x-y", "x+y")],
    ["מרכז", pair("2x-5y", "x-2y", r`,\ x(0)=1,\ y(0)=0`)],
    ["עם קבוע", pair("x+2y+3", "2x+y-3")],
    ["עם אקספוננט", pair("x+2y+e^{t}", "2x+y")],
    ["תהודה", pair("y", r`-x+\cos t`)],
  ],
  nonlinear: [
    ["טורף ונטרף", pair("x(2-y)", "y(x-1)")],
    ["תחרות", pair("x(3-x-2y)", "y(2-x-y)")],
    ["באר כפולה", pair("y", "x-x^3")],
    ["מטוטלת", pair("y", r`-\sin x`)],
    ["ואן דר פול", pair("y", "(1-x^2)y-x")],
    ["פרבולה וישר", pair("x-y", "x^2-4")],
  ],
};

export function SystemsPanel({ board, onClose, selected }: ToolProps) {
  const [latex, field] = useFormula("systems.system", EXAMPLES.linear[0][1], selected, readSystem);
  const [kind, setKind] = useKept<Kind>("systems.kind", "linear");
  const [way, setWay] = useKept<Way>("systems.way", "eigen");
  const { value, error } = useMemo(() => attempt((): { answer: Shown; linear: boolean; curves?: [Expr, Expr] } => {
    const s = readSystem(latex);
    const L = asLinear(s);
    if (!L) return { answer: equilibria(s), linear: false };
    const a = solveLinearSystem(L, way);
    return { answer: a, linear: true, ...(L.start ? { curves: [a.x, a.y] } : {}) };
  }), [latex, way]);
  // the picture is there also when there is no solution to write
  const picture = useMemo((): SimState | null => {
    try {
      const { f, g, start } = readSystem(latex);
      return isConstant(f, "t") && isConstant(g, "t") ? (phaseState(f, g, start) as SimState) : null;
    } catch {
      return null;
    }
  }, [latex]);
  const curve = (name: string, e: Expr, color: string) => ({ latex: `${name}=${toLatex(substitute(e, "t", variable("x")))}`, color });
  return (
    <ToolPanel title="מערכות מד״ר" onClose={onClose}>
      <Choice<Kind> label="דוגמאות של" value={kind} onChange={setKind} options={[["linear", "לינארית"], ["nonlinear", "לא לינארית"]]} />
      {field("המערכת, כל משוואה בשורה. אפשר להוסיף x(0) ו-y(0) אחרי פסיק", EXAMPLES[kind])}
      {error && <Problem text={error} />}
      {value?.linear && <Choice<Way> label="הדרך" value={way} onChange={setWay} options={Object.entries(WAYS) as [Way, string][]} />}
      {value && <Solution answer={value.answer} board={board} />}
      <div className="tool-row">
        {picture && <button className="btn small" onClick={() => board.simulation("phase", picture)}>הדמיה: מישור הפאזות</button>}
        {value?.curves && (
          <GraphButton board={board} seed={{ expressions: [curve("f\\left(x\\right)", value.curves[0], INK.green), curve("g\\left(x\\right)", value.curves[1], INK.orange)], bounds: { left: -1, right: 5, bottom: -6, top: 10 } }}>
            {"גרף: x(t) בירוק, y(t) בכתום"}
          </GraphButton>
        )}
      </div>
    </ToolPanel>
  );
}
