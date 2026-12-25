import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { bound, need } from "../../draw/nice";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { AnswerList } from "../../ui/AnswerList";
import { ToolPanel } from "../../ui/ToolPanel";
import { readIn } from "../read";
import { extreme, transform } from "../transform";

const r = String.raw;
const read = (latex: string) => readIn(latex, ["x"], "parameters");
const DENSITIES = [
  ["אחידה (0,1)", "1", "0", "1"],
  ["מעריכית", r`\lambda e^{-\lambda x}`, "0", "∞"],
  ["נורמלית סטנדרטית", r`\frac{1}{\sqrt{2\pi}}e^{-\frac{x^2}{2}}`, "-∞", "∞"],
  ["2x", "2x", "0", "1"],
] as const;

export function TransformPanel({ board, onClose, selected }: ToolProps) {
  const [mode, setMode] = useKept<"function" | "max" | "min">("transform.mode", "function");
  const [f, densityField, setF] = useFormula("transform.f", "1", selected, read);
  const [g, functionField] = useFormula("transform.g", r`-\frac{\ln x}{\lambda}`, undefined, read);
  const [a, setA] = useKept("transform.a", "0");
  const [b, setB] = useKept("transform.b", "1");
  const [n, setN] = useKept("transform.n", "");
  const { value, error } = useMemo(() => attempt(() => {
    const density = read(f);
    const fn = mode === "function" ? read(g) : null;
    const parameters = [...new Set([...density.parameters, ...(fn?.parameters ?? [])])];
    const d = { f: density.e, parameters, a: bound(a, "תחילת התחום"), b: bound(b, "סוף התחום") };
    return fn ? transform(d, fn.e) : extreme(d, mode as "max" | "min", n.trim() ? need(n, "n") : null);
  }), [mode, f, g, a, b, n]);
  return (
    <ToolPanel title="טרנספורמציה של משתנה מקרי" onClose={onClose}>
      <Choice label="מה מחפשים" value={mode} onChange={setMode} options={[["function", "Y = g(X)"], ["max", "מקסימום"], ["min", "מינימום"]]} />
      {densityField("הצפיפות של X")}
      <div className="tool-row">
        <Field label="x מ-" value={a} onChange={setA} width={90} />
        <Field label="עד" value={b} onChange={setB} width={90} />
      </div>
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {DENSITIES.map(([name, latex, from, to]) => <button key={name} type="button" className="chip-btn" onClick={() => { setF(latex); setA(from); setB(to); }}>{name}</button>)}
      </div>
      {mode === "function"
        ? functionField("‏Y שווה ל-", [["x²", "x^2"], ["|x|", r`\left|x\right|`], ["2x+3", "2x+3"], ["e^x", "e^x"], ["-ln x / λ", r`-\frac{\ln x}{\lambda}`]])
        : <Field label="מספר המשתנים n (ריק: האות n)" value={n} onChange={setN} width={220} />}
      {error && <Problem text={error} />}
      {value && <AnswerList title="הפתרון בצעדים" answers={value.answers} board={board} resetKey={value} />}
    </ToolPanel>
  );
}
