import { useMemo, useState } from "react";
import { attempt, Choice, Field, Pick } from "../draw/ui";
import { MathView } from "../math/MathView";
import { answersHidden } from "../settings";
import { figureOf } from "../revolve/revolve";
import { ToolPanel } from "../ui/ToolPanel";
import type { FigureSource } from "../board/boardActions";
import type { Skeleton } from "../probability/shapes";
import { areaAt, areasOn, solved, volumeOf, withoutArea, type GraphArea } from "./area";
import { BAR_KINDS, barsIn, barsOf, kindsFor, withoutBars, type BarKind } from "./bars";
import { functionsOf } from "./points";
import { useGraphClicks, type GraphAccess } from "./useGraphClicks";

interface Out {
  onLines: (latex: string[]) => void;
  onDiagram: (skeletons: Skeleton[], source: FigureSource) => void;
}
interface Props extends GraphAccess, Out {
  /** Volumes aren't in the 4 unit program. */
  volumes: boolean;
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

/** The body that the area makes when it turns around the x-axis. It's calculated only when it's asked for. */
function Turned({ area, safely, onLines, onDiagram }: { area: GraphArea; safely: (run: () => void) => void } & Out) {
  const [unsure, setUnsure] = useState(false);
  return (
    <>
    <div className="tool-row" role="group" aria-label="סיבוב סביב ציר x">
      <span className="tool-hint">סיבוב סביב ציר x:</span>
      <button className="btn small" title="כותב בלוח רק את האינטגרל של הנפח" onClick={() => safely(() => onLines([volumeOf(area).integral]))}>נפח ללוח</button>
      <button className="btn small" title="האינטגרל, פתיחת הריבוע, הצבת הגבולות והתוצאה" onClick={() => safely(() => { const { way, verified } = volumeOf(area); setUnsure(!verified); onLines(way); })}>נפח עם הדרך</button>
      <button className="btn small" title="ציור של הגוף, עם חתך אחד" onClick={() => safely(() => { const { body, ask } = volumeOf(area); onDiagram(body, figureOf(ask)); })}>צייר את הגוף</button>
    </div>
    {unsure && <p className="tool-hint" role="status">הנפח לא אומת, בדוק ידנית.</p>}
    </>
  );
}

/** Areas on a graph: a click between the graphs shades the place, and its integral goes to the board. */
export function AreaPanel({ onLines, onDiagram, volumes, onClose, ...graph }: Props) {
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
          <Pick<BarKind | ""> label="מלבנים בתוך השטח" value={barsOf(graph.read().items, area.n) ?? ""} options={[["", "ללא"], ...(attempt(() => kindsFor(area)).value ?? []).map((kind) => [kind, BAR_KINDS[kind]] as const)]}
            onChange={(kind) => safely(() => apply(kind ? barsIn(graph.read().items, area, kind) : { expressions: [], removed: withoutBars(area.n) }))} />
          {volumes && <Turned area={area} safely={safely} onLines={onLines} onDiagram={onDiagram} />}
          <div className="tool-row"><button className="btn small" onClick={() => safely(() => apply(withoutArea(area.n)))}>מחק</button></div>
        </section>
      ))}
    </ToolPanel>
  );
}
