import { useState } from "react";
import { Pick } from "../draw/ui";
import { MathView } from "../math/MathView";
import { answersHidden } from "../settings";
import { ToolPanel } from "../ui/ToolPanel";
import { functionsOf, type GraphFunction } from "./points";
import { useGraphClicks, type GraphAccess } from "./useGraphClicks";
import { AXIS, changedWhere, compareOn, graphAt, RELATIONS, solvedWhere, wheresOn, withoutWhere, type GraphWhere } from "./where";

interface Props extends GraphAccess {
  onLines: (latex: string[]) => void;
  onClose: () => void;
}

/** Where one graph is above another: two clicks, and one more uncovers the colours, the points and the answer together. */
export function WherePanel({ onLines, onClose, ...graph }: Props) {
  const [first, setFirst] = useState<GraphFunction | null>(null);
  const { list, waiting, wait, safely, apply } = useGraphClicks(graph, wheresOn, (items, view, at) => {
    const { read, skipped } = functionsOf(items, view);
    // alone on the graph, it can only be compared with the axis
    const [f, g] = read.length === 1 && !skipped.length ? [read[0], AXIS] : [first, graphAt(items, view, at)];
    if (!f) {
      setFirst(g);
      return null;
    }
    // also when there is nothing to compare, so that the next click starts again
    setFirst(null);
    return compareOn(items, f, g, !answersHidden());
  });
  const redraw = (w: GraphWhere) => safely(() => apply(changedWhere(graph.read().items, w)));
  return (
    <ToolPanel title="אי־שוויון בגרף" onClose={onClose} footer={<button className="btn primary" disabled={waiting} onClick={wait}>{waiting ? "מחכה ללחיצה על הגרף…" : "הוסף אי־שוויון"}</button>}>
      <p className="tool-hint" role="status">
        {!waiting ? "מה שנצבע לא משתנה כשעורכים את הפונקציה. מוחקים ולוחצים שוב." : first ? <>הגרף הראשון: <MathView latex={first.latex} />. עכשיו לוחצים על השני, או על ציר x.</> : "לוחצים על הגרף הראשון ואחריו על השני, או על ציר x."}
      </p>
      {list.map((w) => <Comparison key={w.n} w={w} onChange={redraw} onLines={(lines) => safely(() => onLines(lines))} onDelete={() => safely(() => apply(withoutWhere(graph.read().items, w.n)))} />)}
    </ToolPanel>
  );
}

function Comparison({ w, onChange, onLines, onDelete }: { w: GraphWhere; onChange: (w: GraphWhere) => void; onLines: (latex: string[]) => void; onDelete: () => void }) {
  let done;
  try {
    done = solvedWhere(w);
  } catch {
    done = null; // it was changed in the graph itself
  }
  return (
    <section className="tool-section graph-tangent" aria-label={`אי־שוויון ${w.n}`}>
      {done && <div className="lin-formula" dir="ltr"><MathView latex={done.question} /></div>}
      <Pick label="הסימן" value={w.rel} onChange={(rel) => onChange({ ...w, rel })} options={RELATIONS} />
      {done && w.open && <div className="lin-formula" dir="ltr"><MathView latex={done.answer} /></div>}
      {done && w.open && !done.verified && <p className="tool-hint">לא אומת, בדוק ידנית.</p>}
      {done && w.open && done.approx && <p className="tool-hint">חלק מהנקודות מקורבות.</p>}
      <div className="tool-row">
        {done && <button className="btn small" aria-expanded={w.open} onClick={() => onChange({ ...w, open: !w.open })}>{w.open ? "הסתר" : "הצג הכול"}</button>}
        {done && <button className="btn small" title="כותב בלוח רק את אי־השוויון ואת התחום שיצא" onClick={() => onLines([`${done.question}\\ \\Rightarrow\\ ${done.answer}`])}>תשובה ללוח</button>}
        {done && <button className="btn small" title="המשוואה, הפתרונות שלה, והתשובה מתוך הגרף" onClick={() => onLines(done.way)}>עם הדרך</button>}
        <button className="btn small" onClick={onDelete}>מחק</button>
      </div>
    </section>
  );
}
