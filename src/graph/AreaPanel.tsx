import { useMemo, useState } from "react";
import { Choice, Field } from "../draw/ui";
import { MathView } from "../math/MathView";
import { answersHidden } from "../settings";
import { ToolPanel } from "../ui/ToolPanel";
import { areaAt, areasOn, solved, withoutArea, type GraphArea } from "./area";
import { functionsOf } from "./points";
import { useGraphClicks, type GraphAccess } from "./useGraphClicks";

interface Props extends GraphAccess {
  onLines: (latex: string[]) => void;
  onClose: () => void;
}

/** The integral of an area, and its value when the answer is open. */
function Answer({ area, onLines }: { area: GraphArea; onLines: (latex: string[]) => void }) {
  const [flipped, setFlipped] = useState(false);
  const done = useMemo(() => {
    try {
      return solved(area);
    } catch {
      return null; // it was changed in the graph itself
    }
  }, [area]);
  if (!done) return null;
  const shown = flipped !== !answersHidden();
  return (
    <>
      <div className="lin-formula" dir="ltr"><MathView latex={done.integral} fontSize={15} /></div>
      {shown && <div className="lin-formula" dir="ltr"><MathView latex={`S=${done.answer}`} fontSize={15} /></div>}
      {shown && !done.verified && <p className="tool-hint">לא אומת, בדוק ידנית.</p>}
      <div className="tool-row">
        <button className="btn small" aria-expanded={shown} onClick={() => setFlipped(!flipped)}>{shown ? "הסתר תשובה" : "הצג תשובה"}</button>
        <button className="btn small" title="כותב בלוח רק את האינטגרל עם הגבולות" onClick={() => onLines([done.integral])}>אינטגרל ללוח</button>
        <button className="btn small" title="האינטגרל, הפונקציה הקדומה, הצבת הגבולות והתוצאה" onClick={() => onLines(done.way)}>עם הדרך</button>
      </div>
    </>
  );
}

/** Areas on a graph: a click between the graphs shades the place, and its integral goes to the board. */
export function AreaPanel({ onLines, onClose, ...graph }: Props) {
  const [several] = useState(() => { const { items, view } = graph.read(); return functionsOf(items, view).read.length > 1; });
  const [between, setBetween] = useState<"axis" | "graphs">(several ? "graphs" : "axis");
  const [ends, setEnds] = useState({ from: "", to: "" });
  const { list, waiting, wait, safely, apply } = useGraphClicks(graph, areasOn, (items, view, at) => areaAt(items, view, at, between, ends));
  return (
    <ToolPanel title="שטח בגרף" onClose={onClose} footer={<button className="btn primary" disabled={waiting} onClick={wait}>{waiting ? "מחכה ללחיצה על הגרף…" : "הוסף שטח"}</button>}>
      {several && <Choice label="איזה שטח" value={between} onChange={setBetween} options={[["graphs", "בין שני גרפים"], ["axis", "בין גרף לציר x"]]} />}
      <div className="tool-row">
        <Field label="מ-" hint="ריק: עד החיתוך" width={120} value={ends.from} onChange={(from) => setEnds({ ...ends, from })} />
        <Field label="עד" hint="ריק: עד החיתוך" width={120} value={ends.to} onChange={(to) => setEnds({ ...ends, to })} />
      </div>
      <p className="tool-hint">{waiting ? "לוחצים בתוך האזור. כשהאזור פתוח, או כשרוצים רק חלק ממנו, כותבים קודם את הגבולות." : "שטח שנצבע לא משתנה כשעורכים את הפונקציה. מוחקים אותו ולוחצים שוב."}</p>
      {list.map((area) => (
        <section key={area.n} className="tool-section graph-tangent" aria-label={`שטח ${area.n}`}>
          <h3>{area.g === null ? "בין הציר ל־" : "בין "}<MathView latex={`y=${area.f}`} />{area.g !== null && <> ל־<MathView latex={`y=${area.g}`} /></>}</h3>
          <Answer area={area} onLines={(lines) => safely(() => onLines(lines))} />
          <div className="tool-row"><button className="btn small" onClick={() => safely(() => apply(withoutArea(area.n)))}>מחק</button></div>
        </section>
      ))}
    </ToolPanel>
  );
}
