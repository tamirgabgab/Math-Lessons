import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Check, Field, Pick, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { readFunction } from "../../investigate/investigate";
import { useFourUnits } from "../../profiles/scope";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { solveArea, type AreaKind } from "../area";
import type { LetterAreaKind } from "../letterArea";
import { solveTangent, type TangentKind } from "../tangent";
import { LetterArea } from "./LetterArea";

const r = String.raw;
type Kind = TangentKind | AreaKind;
/** The questions about areas with letters have a form of their own. */
const LETTERS: readonly string[] = ["areaFind", "areaSplit", "areaBest"] satisfies LetterAreaKind[];
const withLetters = (k: Kind | LetterAreaKind): k is LetterAreaKind => LETTERS.includes(k);
const KINDS: [Kind | LetterAreaKind, string][] = [
  ["at", "משיק בנקודה"],
  ["slope", "משיק עם שיפוע נתון"],
  ["outer", "משיק מנקודה חיצונית"],
  ["letters", "פרמטרים לפי משיק נתון"],
  ["touch", "מתי ישר משיק לגרף"],
  ["extremum", "פרמטרים לפי נקודת קיצון"],
  ["graphs", "שטח בין שני גרפים"],
  ["axis", "שטח בין גרף לציר x"],
  ["tangent", "שטח בין גרף למשיק"],
  ["tangentX", "שטח: גרף, משיק וציר x"],
  ["tangentY", "שטח: גרף, משיק וציר y"],
  ["areaFind", "מציאת אות לפי שטח נתון"],
  ["areaSplit", "ישר שמחלק שטח"],
  ["areaBest", "שטח מינימלי או מקסימלי"],
];
const AREAS: readonly Kind[] = ["graphs", "axis", "tangent", "tangentX", "tangentY"];
/** The function and the other fields, in the order of `use`. */
const EXAMPLES: Record<Kind, [string, string, Partial<Fields>][]> = {
  at: [["פולינום", r`f(x)=x^3-3x`, { x0: "2" }], ["מנה", r`f(x)=\frac{x^2+1}{x-1}`, { x0: "2" }], ["ln", r`f(x)=\ln x`, { x0: "e" }], ["סינוס", r`f(x)=\sin x`, { x0: "π/3" }]],
  slope: [["שיפוע 9", r`f(x)=x^3-3x^2`, { slope: "9" }], ["משיק אופקי", r`f(x)=x+\frac{4}{x}`, { slope: "0" }]],
  outer: [["פרבולה", r`f(x)=x^2`, { p: "1", q: "-3" }], ["מהראשית", r`f(x)=e^x`, { p: "0", q: "0" }], ["שורש", r`f(x)=\sqrt{x}`, { p: "-1", q: "0" }]],
  letters: [["פרבולה", r`f(x)=ax^2+bx`, { x0: "1", line: "y=5x-3" }], ["מעריכית", r`f(x)=ae^{bx}`, { x0: "0", line: "y=6x+2" }]],
  touch: [["ישר דרך הראשית", r`f(x)=x^2+1`, { line: "y=kx" }], ["ln", r`f(x)=\ln x`, { line: "y=kx" }], ["פרמטר בפונקציה", r`f(x)=x^2+ax+4`, { line: "y=2x" }]],
  extremum: [["שני פרמטרים", r`f(x)=x^3+ax^2+bx`, { p: "1", q: "4" }], ["פרמטר אחד", r`f(x)=x+\frac{a}{x}`, { p: "2", q: "" }]],
  graphs: [["פרבולה וישר", r`f(x)=x^2`, { g: "g(x)=2x", from: "", to: "" }], ["שני חלקים", r`f(x)=x^3`, { g: "g(x)=x", from: "", to: "" }], ["עם גבולות", r`f(x)=\frac{1}{x}`, { g: "g(x)=x", from: "1", to: "3" }]],
  axis: [["פרבולה", r`f(x)=4-x^2`, { from: "", to: "" }], ["מעל ומתחת", r`f(x)=x^2-4x+3`, { from: "0", to: "3" }], ["סינוס", r`f(x)=\sin x`, { from: "0", to: "2π" }]],
  tangent: [["פולינום", r`f(x)=x^3-3x`, { x0: "1" }], ["x³", r`f(x)=x^3`, { x0: "1" }]],
  tangentX: [["פרבולה", r`f(x)=x^2`, { x0: "2" }], ["שורש", r`f(x)=\sqrt{x}`, { x0: "4" }], ["ln", r`f(x)=\ln x`, { x0: "e" }]],
  tangentY: [["מעריכית", r`f(x)=e^x`, { x0: "1" }], ["פרבולה", r`f(x)=x^2+1`, { x0: "2" }]],
};
interface Fields { x0: string; slope: string; p: string; q: string; line: string; g: string; from: string; to: string }
const START: Fields = { x0: "2", slope: "9", p: "1", q: "-3", line: "y=5x-3", g: "g(x)=2x", from: "", to: "" };

export function TangentPanel(props: ToolProps) {
  const { board, onClose, selected } = props;
  const [kind, setKind] = useKept<Kind | LetterAreaKind>("tangent.kind", "at");
  if (!withLetters(kind)) return <Plain {...props} kind={kind} setKind={setKind} />;
  return (
    <ToolPanel title="משיקים ושטחים" onClose={onClose}>
      <Pick label="השאלה" value={kind} onChange={setKind} options={KINDS} />
      <LetterArea key={kind} board={board} kind={kind} selected={selected} />
    </ToolPanel>
  );
}

function Plain({ board, onClose, selected, kind, setKind }: ToolProps & { kind: Kind; setKind: (k: Kind | LetterAreaKind) => void }) {
  const four = useFourUnits();
  const [f, field, setF] = useFormula("tangent.f", EXAMPLES.at[0][1], selected, (l) => void readFunction(l));
  const [g, second, setG] = useFormula("tangent.g", START.g, undefined, (l) => void readFunction(l));
  const [fields, setFields] = useKept<Fields>("tangent.fields", START);
  const [normal, setNormal] = useKept("tangent.normal", false);
  const area = AREAS.includes(kind);
  const { value, error } = useMemo(
    () => attempt(() => (area ? solveArea({ ...fields, g, f, kind: kind as AreaKind }) : solveTangent({ ...fields, f, normal, kind: kind as TangentKind }))),
    [area, kind, f, g, fields, normal],
  );
  const input = (id: keyof Fields, label: string, width = 80) => <Field label={label} value={fields[id]} onChange={(v) => setFields({ ...fields, [id]: v })} width={width} />;
  const fill = (values: Partial<Fields>) => {
    setFields({ ...fields, ...values });
    if (values.g) setG(values.g);
  };
  const choose = (next: Kind | LetterAreaKind) => {
    setKind(next);
    if (withLetters(next)) return;
    // an exercise of another kind seldom fits, so its own example comes instead
    const [, latex, values] = EXAMPLES[next][0];
    try {
      if (AREAS.includes(next)) solveArea({ ...fields, g, f, kind: next as AreaKind });
      else solveTangent({ ...fields, f, normal, kind: next as TangentKind });
    } catch {
      setF(latex);
      fill(values);
    }
  };
  return (
    <ToolPanel
      title="משיקים ושטחים"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!value?.sketch.length} onClick={() => value && board.diagram(value.sketch)}>הוסף ציור</button>
          {value && <GraphButton board={board} seed={value.seed} slot="tangent">הוסף גרף</GraphButton>}
        </>
      }
    >
      <Pick<Kind | LetterAreaKind> label="השאלה" value={kind} onChange={choose} options={KINDS} />
      {field("הפונקציה")}
      {kind === "graphs" && second("הפונקציה השנייה")}
      <Examples list={EXAMPLES[kind].filter(([name]) => !four || name !== "סינוס")} use={(latex, values) => { setF(latex); fill(values); }} />
      <div className="tool-row">
        {(kind === "at" || kind === "letters" || kind === "tangent" || kind === "tangentX" || kind === "tangentY") && input("x0", "נקודת ההשקה, x =")}
        {kind === "slope" && input("slope", "השיפוע")}
        {(kind === "outer" || kind === "extremum") && <>{input("p", "x =")}{input("q", kind === "extremum" ? "y = (אפשר להשאיר ריק)" : "y =")}</>}
        {(kind === "letters" || kind === "touch") && input("line", kind === "letters" ? "המשיק" : "הישר", 130)}
        {(kind === "graphs" || kind === "axis") && <>{input("from", "מ-x =")}{input("to", "עד x =")}</>}
      </div>
      {(kind === "graphs" || kind === "axis") && <p className="tool-hint">בלי גבולות השטח נמצא בין נקודות החיתוך.</p>}
      {kind === "at" && <Check label="גם את הנורמל" value={normal} onChange={setNormal} />}
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value} board={board} />
          {value.sketch.length > 0 && <Covered title="הציור" skeletons={value.sketch} />}
        </>
      )}
    </ToolPanel>
  );
}
