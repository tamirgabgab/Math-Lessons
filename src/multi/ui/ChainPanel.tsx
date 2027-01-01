import { useDeferredValue, useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Preview, Problem, useKept } from "../../draw/ui";
import { StepList } from "../../linalg/ui/parts";
import { ToolPanel } from "../../ui/ToolPanel";
import { chainRule, readChain, VARS } from "../chain";
import { drawTree } from "../chainTree";

const r = String.raw;
/** Name, on what the variables depend, f, and the variables. */
const EXAMPLES: [string, "t" | "uv", string, string[]][] = [
  ["על מעגל", "t", "x^2y", [r`\cos t`, r`\sin t`]],
  ["u ו-v", "uv", "x^2+y^2", [r`u\cos v`, r`u\sin v`]],
  ["שלושה משתנים", "t", "xy+w^2", ["t", "t^2", "e^t"]],
  ["פונקציה כללית", "t", "", ["", ""]],
  ["f כללית, u ו-v", "uv", "", ["u^2-v^2", "2uv"]],
];

/** The chain rule as a tree, and in steps. */
export function ChainPanel({ board, onClose, selected, editing }: ToolProps) {
  const [by, setBy] = useKept<"t" | "uv">("chain.by", "t");
  const [many, setMany] = useKept<"2" | "3">("chain.many", "2");
  const two = by === "uv";
  const [f, fField, setF] = useFormula("chain.f", "x^2y", selected, (latex) => readChain(latex, VARS.slice(0, Number(many))));
  const none = () => {};
  const [x, xField, setX] = useFormula("chain.x", r`\cos t`, undefined, none);
  const [y, yField, setY] = useFormula("chain.y", r`\sin t`, undefined, none);
  const [w, wField, setW] = useFormula("chain.w", "e^t", undefined, none);
  // the field shows the letter at once, and the solution follows
  const ask = useDeferredValue(useMemo(() => ({ f, inner: [x, y, w].slice(0, Number(many)), two }), [f, x, y, w, many, two]));
  const { value, error } = useMemo(() => attempt(() => {
    const solved = chainRule(ask);
    return { ...solved, tree: drawTree(solved.branches) };
  }), [ask]);
  const args = two ? "(u, v)" : "(t)";
  return (
    <ToolPanel title="כלל השרשרת" onClose={onClose}>
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {EXAMPLES.map(([name, on, F, inner]) => <button key={name} type="button" className="chip-btn" onClick={() => { setBy(on); setMany(inner.length === 3 ? "3" : "2"); setF(F); setX(inner[0]); setY(inner[1]); if (inner.length === 3) setW(inner[2]); }}>{name}</button>)}
      </div>
      <Choice label="כמה משתנים יש ל-f" value={many} onChange={setMany} options={[["2", "x, y"], ["3", "x, y, w"]]} />
      <Choice label="במה הם תלויים" value={by} onChange={setBy} options={[["t", "t"], ["uv", "u, v"]]} />
      {fField(`z = f(${many === "3" ? "x, y, w" : "x, y"})`)}
      {xField(`x${args}`)}
      {yField(`y${args}`)}
      {many === "3" && wField(`w${args}`)}
      <p className="tool-hint">שדה ריק הוא פונקציה כללית, ואז כותבים את הנגזרת שלה באותיות.</p>
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={value.tree} />
          <button className="btn primary" onClick={() => board.diagram(value.tree)}>{editing ? "עדכן את העץ" : "הוסף את העץ ללוח"}</button>
          <p className="tool-hint">בלוח מסמנים את העץ ובוחרים "מסלולים בעץ": לחיצה על סוף של מסלול כותבת את המכפלה שלו.</p>
          {!value.verified && <Problem text="התוצאה לא אומתה, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.steps} board={board} explained />
        </>
      )}
    </ToolPanel>
  );
}
