import { Icon } from "../ui/icons";
import { dockGraph, ENGINE_LABEL, engineOf, graphSrc, type GraphData } from "./graphs";

/** A graph of the board, open beside it. It is the graph itself and not a copy, so everything that changes a graph works here too. */
export function DockedGraph({ id, data, onFreeze }: { id: string; data: GraphData; onFreeze: () => void }) {
  return (
    <section className="docked-graph" aria-label="גרף לצד הלוח">
      <header className="graph-embed-header">
        <span className="graph-name">{ENGINE_LABEL[engineOf(data)]} · {data.app === "3d" ? "תלת-ממד" : "דו-ממד"}</span>
        <button className="graph-expand docked-first" onClick={onFreeze} title="מחזיר את הגרף ללוח כתמונה שאפשר לצייר עליה"><Icon name="pen" size={14} /> צייר עליו</button>
        <button className="graph-expand" onClick={() => dockGraph(null)} title="הגרף חוזר למקומו בלוח"><Icon name="close" size={14} /> החזר ללוח</button>
      </header>
      <iframe data-key={id} className={`graph-frame ${engineOf(data)}`} title="גרף לצד הלוח" src={graphSrc(id, data)} />
    </section>
  );
}
