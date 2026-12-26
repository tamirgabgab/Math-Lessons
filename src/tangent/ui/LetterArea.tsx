import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { readFunction } from "../../investigate/investigate";
import type { Goal } from "../../optimum/solve";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { solveLetterArea, type LetterAreaKind } from "../letterArea";

const r = String.raw;
interface Fields { from: string; to: string; area: string; known: string; letter: string; line: string; ratio: string; goal: Goal }
const NONE: Fields = { from: "", to: "", area: "36", known: "", letter: "", line: "x=k", ratio: "1:1", goal: "min" };
type Example = [string, string, Partial<Fields> & { g?: string }];
const EXAMPLES: Record<LetterAreaKind, Example[]> = {
  areaFind: [
    ["פרבולה וציר x", r`f(x)=ax-x^2`, { area: "36", known: "a>0" }],
    ["פרבולה וישר", r`f(x)=x^2`, { g: "g(x)=ax", area: "9/2" }],
    ["האות בגבול", r`f(x)=\frac{1}{x}`, { from: "1", to: "a", area: "2", known: "a>1" }],
    ["שורש", r`f(x)=\sqrt{x}`, { to: "a", from: "0", area: "18", known: "a>0" }],
    ["שתי אותיות", r`f(x)=ax-x^2`, { area: "36b^3", known: "a>0, b>0", letter: "a" }],
  ],
  areaSplit: [
    ["x = k", r`f(x)=x^2`, { from: "0", to: "4", line: "x=k" }],
    ["y = k", r`f(x)=x^2`, { g: "g(x)=4", line: "y=k", known: "k>0" }],
    ["y = kx", r`f(x)=4x-x^2`, { line: "y=kx" }],
    ["יחס 1:7", r`f(x)=\sqrt{x}`, { from: "0", to: "9", line: "x=k", ratio: "1:7" }],
    ["עם פרמטר", r`f(x)=ax-x^2`, { line: "y=kx", known: "a>0" }],
  ],
  areaBest: [
    ["ישר דרך נקודה", r`f(x)=x^2`, { g: "g(x)=ax+1" }],
    ["רצועה ברוחב קבוע", r`f(x)=4x-x^2`, { from: "a", to: "a+1", known: "0<a<3", goal: "max" }],
    ["פרמטר בפונקציה", r`f(x)=a^2x-ax^2+x`, { from: "0", to: "1", known: "a>0" }],
    ["שתי אותיות", r`f(x)=x^2`, { g: "g(x)=ax+b", known: "b>0", letter: "a" }],
  ],
};

/** Areas with letters: finding a letter by the area, a line that splits a region, the smallest and the largest area. */
export function LetterArea({ board, kind, selected }: { board: ToolProps["board"]; kind: LetterAreaKind; selected?: string }) {
  const at = EXAMPLES[kind][0][2];
  const [f, field, setF] = useFormula(`tangent.${kind}.f`, EXAMPLES[kind][0][1], selected, (l) => void readFunction(l));
  const [g, second, setG] = useFormula(`tangent.${kind}.g`, at.g ?? "g(x)=2x", undefined, (l) => void readFunction(l));
  const [two, setTwo] = useKept(`tangent.${kind}.two`, at.g !== undefined);
  const [fields, setFields] = useKept<Fields>(`tangent.${kind}.fields`, { ...NONE, ...at });
  const { value, error } = useMemo(() => attempt(() => solveLetterArea({ ...fields, kind, f, g: two ? g : "" })), [kind, f, g, two, fields]);
  const input = (id: Exclude<keyof Fields, "goal">, label: string, width = 80) => <Field label={label} value={fields[id]} onChange={(v) => setFields({ ...fields, [id]: v })} width={width} />;
  return (
    <>
      {field("הפונקציה")}
      <Choice label="השטח הוא" value={two ? "graphs" : "axis"} onChange={(v) => setTwo(v === "graphs")} options={[["axis", "עם ציר x"], ["graphs", "עם פונקציה שנייה"]]} />
      {two && second("הפונקציה השנייה")}
      <Examples list={EXAMPLES[kind]} use={(latex, values) => { const { g: other, ...rest } = values; setF(latex); setTwo(other !== undefined); if (other) setG(other); setFields({ ...NONE, ...rest }); }} />
      <div className="tool-row">
        {input("from", "מ-x =")}{input("to", "עד x =")}
        {kind === "areaFind" && input("area", "השטח הנתון")}
        {kind === "areaSplit" && <>{input("line", "הישר", 90)}{input("ratio", "היחס", 70)}</>}
      </div>
      <div className="tool-row">
        {input("known", "תנאים על האותיות", 170)}
        {kind !== "areaSplit" && input("letter", "האות שמחפשים", 90)}
        {kind === "areaBest" && <Choice label="השטח" value={fields.goal} onChange={(goal) => setFields({ ...fields, goal })} options={[["min", "הקטן ביותר"], ["max", "הגדול ביותר"]]} />}
      </div>
      <p className="tool-hint">אפשר עד ארבע אותיות, בפונקציות, בגבולות ובשטח. בלי גבולות השטח נמצא בין נקודות החיתוך.{kind === "areaSplit" ? " ביחס, החלק הראשון הוא השמאלי, או החלק שבין הפונקציה הראשונה לישר." : ""}</p>
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value} board={board} />
          {value.sketch.length > 0 && <Covered title="הציור" skeletons={value.sketch} />}
          <div className="tool-row">
            <button className="btn primary" disabled={!value.sketch.length} onClick={() => void board.diagram(value.sketch)}>הוסף ציור</button>
            {value.seed && <GraphButton board={board} seed={value.seed} slot="tangent">הוסף גרף</GraphButton>}
          </div>
        </>
      )}
    </>
  );
}
