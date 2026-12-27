import { useState } from "react";
import { Choice } from "../draw/ui";
import { MathView } from "../math/MathView";
import { ToolPanel } from "../ui/ToolPanel";
import { boardLine, otherLine, tangentOn, tangentsOf, withoutTangent } from "./tangent";
import { useGraphClicks, type GraphAccess } from "./useGraphClicks";

interface Props extends GraphAccess {
  onLine: (latex: string) => void;
  onClose: () => void;
}
type Kind = "tangent" | "normal";
const NAMES = { tangent: "משיק", normal: "נורמל" };

/** Tangents and normals of a graph: a click on the function puts one, and the point is dragged in the graph itself. */
export function TangentPanel({ onLine, onClose, ...graph }: Props) {
  const [kind, setKind] = useState<Kind>("tangent");
  const { list, waiting, wait, safely, apply } = useGraphClicks(graph, tangentsOf, (items, view, at) => tangentOn(items, view, at, kind === "normal"));
  return (
    <ToolPanel title="משיק ונורמל בגרף" onClose={onClose} footer={<button className="btn primary" disabled={waiting} onClick={wait}>{waiting ? "מחכה ללחיצה על הגרף…" : `הוסף ${NAMES[kind]}`}</button>}>
      <Choice label="מה להוסיף" value={kind} onChange={setKind} options={[["tangent", NAMES.tangent], ["normal", NAMES.normal]]} />
      <p className="tool-hint">{waiting ? "לוחצים על הקו של הפונקציה, במקום שבו הישר צריך לגעת." : "את הנקודה גוררים בגרף, והישר זז איתה. הנקודה נעצרת בערכים עגולים של x."}</p>
      {list.map((t) => (
        <section key={t.n} className="tool-section graph-tangent">
          <h3>{t.normal ? NAMES.normal : NAMES.tangent} ל־<MathView latex={t.of} /></h3>
          <div className="tool-row">
            <button className="btn small" title="כותב בלוח את משוואת הישר, במקום שבו הנקודה עכשיו" onClick={() => safely(() => onLine(boardLine(graph.read().items, t)))}>משוואה ללוח</button>
            <button className="btn small" onClick={() => safely(() => apply(otherLine(t)))}>{`החלף ל${t.normal ? NAMES.tangent : NAMES.normal}`}</button>
            <button className="btn small" onClick={() => safely(() => apply(withoutTangent(t)))}>מחק</button>
          </div>
        </section>
      ))}
    </ToolPanel>
  );
}
