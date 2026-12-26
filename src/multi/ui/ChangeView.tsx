import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { BoardActions } from "../../board/boardActions";
import { attempt, Choice, Field, Preview, Problem, useKept } from "../../draw/ui";
import { substitute, variable } from "../../investigate/expr";
import { StepList } from "../../linalg/ui/parts";
import { changeVariables, type Given } from "../change";
import { readSurface } from "../common";

const r = String.raw;
/** Name, f, what is given, the two formulas, the region. */
const EXAMPLES: [string, string, Given, string, string, string][] = [
  ["מקבילית", "(x+y)^2", "uv", "x+y", "x-y", "0≤x+y≤2, 0≤x-y≤1"],
  ["משולש", r`e^{\frac{y-x}{y+x}}`, "uv", "y-x", "y+x", "x≥0, y≥0, x+y≤2"],
  ["בין היפרבולות", "x^2y^2", "uv", "xy", r`\frac{y}{x}`, "1≤xy≤2, 1≤y/x≤4, x>0"],
  ["בלי לבודד את x ו-y", "x^2+y^2", "uv", "x^2-y^2", "xy", "1≤x²-y²≤4, 1≤xy≤2, x>0"],
  ["אליפסה", "x^2", "xy", "2u", "3v", "x²/4+y²/9≤1"],
];
/** u = x + y, or only x + y. The letters u and v are kept as x and y inside the calculation. */
const read = (latex: string, given: Given) => {
  const body = latex.replace(/^\s*[uvxy]\s*=/, "");
  if (given === "uv") return readSurface(body);
  const e = readSurface(body, ["u", "v"]);
  return substitute(substitute(e, "u", variable("x")), "v", variable("y"));
};

/** The third way of the double integral: any u and v. */
export function ChangeView({ board, f, setF }: { board: BoardActions; f: string; setF: (latex: string) => void }) {
  const [given, setGiven] = useKept<Given>("double.given", "uv");
  const [first, firstField, setFirst] = useFormula("double.u", "x+y", undefined, (s) => read(s, given));
  const [second, secondField, setSecond] = useFormula("double.v", "x-y", undefined, (s) => read(s, given));
  const [region, setRegion] = useKept("double.region", "0≤x+y≤2, 0≤x-y≤1");
  const { value, error } = useMemo(() => attempt(() => changeVariables(readSurface(f), given, read(first, given), read(second, given), region)), [f, given, first, second, region]);
  const names = given === "uv" ? ["u =", "v ="] : ["x =", "y ="];
  return (
    <>
      <div className="tool-row">
        <span className="muted small">דוגמאות:</span>
        {EXAMPLES.map(([name, e, g, a, b, d]) => <button key={name} type="button" className="chip-btn" onClick={() => { setF(e); setGiven(g); setFirst(a); setSecond(b); setRegion(d); }}>{name}</button>)}
      </div>
      <Choice<Given> label="איך נתונה ההחלפה" value={given} onChange={setGiven} options={[["uv", "u ו-v לפי x ו-y"], ["xy", "x ו-y לפי u ו-v"]]} />
      {firstField(names[0])}
      {secondField(names[1])}
      <Field label="התחום D: אי־שוויונות עם פסיק ביניהם" value={region} onChange={setRegion} width="auto" />
      <p className="tool-hint">אפשר לכתוב &lt;= במקום ≤, וגם גבולות של u ושל v ישירות: <bdi dir="ltr">0≤u≤2</bdi></p>
      {error && <Problem text={error} />}
      {value && (
        <>
          <Preview skeletons={value.picture} />
          <p className="tool-hint">משמאל התחום המקורי, ומימין התחום של u ו-v. באדום: קווים שבהם u קבוע. בירוק: קווים שבהם v קבוע.</p>
          <div className="tool-row">
            <button className="btn small" onClick={() => board.diagram(value.picture)}>הוסף את ציור התחומים</button>
          </div>
          {!value.verified && <Problem text="הערך לא אומת, בדוק ידנית." />}
          <StepList title="הפתרון" steps={value.steps} board={board} explained />
          {value.note && <p className="tool-hint">{value.note}</p>}
        </>
      )}
    </>
  );
}
