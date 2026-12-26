import { useMemo } from "react";
import { useFormula } from "../../analysis/ui/useFormula";
import type { ToolProps } from "../../board/boardActions";
import { attempt, Choice, Field, Preview, Problem, useKept } from "../../draw/ui";
import { GraphButton } from "../../graph/GraphButton";
import { readFunction } from "../../investigate/investigate";
import { Examples, Solution } from "../../steps/ui/Solution";
import { Covered } from "../../study/ui/Covered";
import { ToolPanel } from "../../ui/ToolPanel";
import { revolve, type RevolveAsk } from "../revolve";

const r = String.raw;
type Kind = RevolveAsk["kind"];
type Ends = { from: string; to: string };
const ONE: [string, string, Ends][] = [
  ["שורש", r`f(x)=\sqrt{x}`, { from: "", to: "4" }], ["פרבולה", r`f(x)=4-x^2`, { from: "", to: "" }], ["היפרבולה", r`f(x)=\frac{2}{x}`, { from: "1", to: "4" }],
  ["מעריכית", r`f(x)=e^x`, { from: "0", to: "1" }], ["סינוס", r`f(x)=\sin x`, { from: "0", to: "π" }], ["כדור", r`f(x)=\sqrt{9-x^2}`, { from: "", to: "" }],
];
const TWO: [string, string, string, Ends][] = [
  ["פרבולה וישר", r`f(x)=x^2`, r`g(x)=2x`, { from: "", to: "" }], ["שורש וישר", r`f(x)=\sqrt{x}`, r`g(x)=\frac{x}{2}`, { from: "", to: "" }],
  ["עם גבולות", r`f(x)=e^x`, r`g(x)=1`, { from: "0", to: "2" }], ["משני צדי הציר", r`f(x)=x`, r`g(x)=x^2-2`, { from: "", to: "" }],
];

export function RevolvePanel({ board, onClose, selected }: ToolProps) {
  const [kind, setKind] = useKept<Kind>("revolve.kind", "axis");
  const [f, field, setF] = useFormula("revolve.f", ONE[0][1], selected, (l) => void readFunction(l));
  const [g, second, setG] = useFormula("revolve.g", TWO[0][2], undefined, (l) => void readFunction(l));
  const [ends, setEnds] = useKept<Ends>("revolve.ends", ONE[0][2]);
  const { value, error } = useMemo(() => attempt(() => revolve({ kind, f, g, ...ends })), [kind, f, g, ends]);
  const choose = (next: Kind) => {
    if (next === kind) return;
    setKind(next);
    // the bounds of one kind seldom fit the other
    const [latex, other, limits] = next === "axis" ? [ONE[0][1], g, ONE[0][2]] : [TWO[0][1], TWO[0][2], TWO[0][3]];
    try {
      revolve({ kind: next, f, g, ...ends });
    } catch {
      setF(latex);
      setG(other);
      setEnds(limits);
    }
  };
  return (
    <ToolPanel
      title="גופי סיבוב סביב ציר x"
      onClose={onClose}
      footer={
        <>
          <button className="btn primary" disabled={!value} onClick={() => value && board.diagram(value.body)}>הוסף את הגוף</button>
          <button className="btn" disabled={!value} onClick={() => value && board.diagram(value.region)}>הוסף את השטח</button>
          {value && <GraphButton board={board} seed={value.seed} slot="revolve" app="3d">הוסף גרף תלת-ממדי</GraphButton>}
        </>
      }
    >
      <Choice label="השטח שמסתובב" value={kind} onChange={choose} options={[["axis", "בין גרף לציר x"], ["graphs", "בין שני גרפים"]]} />
      {field("הפונקציה")}
      {kind === "graphs" && second("הפונקציה השנייה")}
      {kind === "axis" ? <Examples list={ONE} use={(latex, limits) => { setF(latex); setEnds(limits); }} /> : <Examples list={TWO} use={(latex, other, limits) => { setF(latex); setG(other); setEnds(limits); }} />}
      <div className="tool-row">
        <Field label="מ-x =" value={ends.from} onChange={(from) => setEnds({ ...ends, from })} width={80} />
        <Field label="עד x =" value={ends.to} onChange={(to) => setEnds({ ...ends, to })} width={80} />
      </div>
      <p className="tool-hint">בלי גבולות השטח נמצא בין נקודות החיתוך.</p>
      {error && <Problem text={error} />}
      {value && (
        <>
          <Solution answer={value} board={board}><section className="tool-section" aria-label="השטח"><h3>השטח שמסתובב</h3><Preview skeletons={value.region} /></section></Solution>
          <Covered title="הגוף שנוצר" skeletons={value.body} />
        </>
      )}
    </ToolPanel>
  );
}
