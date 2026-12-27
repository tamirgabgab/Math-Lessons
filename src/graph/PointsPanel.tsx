import { useMemo, useRef, useState } from "react";
import { MathView } from "../math/MathView";
import { answersHidden } from "../settings";
import { toast } from "../ui/dialogs";
import { ToolPanel } from "../ui/ToolPanel";
import { KEY_POINT, type DesmosItem } from "./list";
import { drawnFor, pointsOf } from "./points";
import type { GraphSeed } from "./seed";

/** The important points of a graph, covered. A click shows one, here and on the graph, and another click hides it. */
export function PointsPanel({ read, change, inflections, onClose }: { read: () => { items: DesmosItem[]; view: { xmin: number; xmax: number } }; change: (seed: GraphSeed) => void; inflections: boolean; onClose: () => void }) {
  const [now, setNow] = useState(read);
  const { groups, skipped } = useMemo(() => pointsOf(now.items, now.view, inflections), [now, inflections]);
  const all = groups.flatMap((g) => g.points);
  /** The points that are on the graph, with their labels. */
  const marks = useRef(new Map(now.items.flatMap((x) => (x.id?.startsWith(KEY_POINT) ? [[x.id, x.label]] : []))));
  const [shown, setShown] = useState<ReadonlySet<string>>(() => new Set(all.filter((p) => marks.current.has(p.id) && marks.current.get(p.id) === p.expression.label).map((p) => p.key)));
  const allShown = all.length > 0 && all.every((p) => shown.has(p.key));
  const show = (keys: ReadonlySet<string>) => {
    const next = drawnFor(all, keys);
    try {
      change({ expressions: [...next].filter(([id, e]) => marks.current.get(id) !== e.label).map(([, e]) => e), removed: [...marks.current.keys()].filter((id) => !next.has(id)) });
      marks.current = new Map([...next].map(([id, e]) => [id, e.label]));
      setShown(keys);
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const again = () => {
    show(new Set()); // they were right for what the graph had before
    setNow(read());
  };
  const toggle = (key: string) => {
    const next = new Set(shown);
    if (!next.delete(key)) next.add(key);
    show(next);
  };
  return (
    <ToolPanel title="נקודות חשובות" onClose={onClose} footer={<button className="btn" onClick={again} title="אחרי שהזזת מחוון או שינית פונקציה">חשב שוב</button>}>
      <div className="tool-section-head">
        <p className="tool-hint">לחיצה על נקודה מציגה אותה בגרף, ועוד לחיצה מסתירה.</p>
        {all.length > 0 && <button className="chip-btn" onClick={() => show(new Set(allShown ? [] : all.map((p) => p.key)))}>{allShown ? "הסתר הכול" : "הצג הכול"}</button>}
      </div>
      {groups.map(({ of, points }) => (
        <section key={of.join()} className="tool-section graph-points">
          <h3>{of.map((latex, i) => <span key={latex}>{i > 0 && " עם "}<MathView latex={latex} /></span>)}</h3>
          {points.map((p) => (
            <button key={p.key} type="button" className={shown.has(p.key) ? "on" : ""} aria-pressed={shown.has(p.key)} onClick={() => toggle(p.key)}>
              {p.what}
              {shown.has(p.key) || !answersHidden() ? <MathView latex={p.tex} /> : <span className="muted small">מכוסה</span>}
            </button>
          ))}
          {!points.length && <p className="tool-hint">אין נקודות כאלה.</p>}
        </section>
      ))}
      {!groups.length && <p className="tool-hint">אין בגרף פונקציה של x שאפשר לבדוק.</p>}
      {skipped.length > 0 && <p className="tool-warning">לא נבדקו: <span dir="ltr">{skipped.map((latex) => <MathView key={latex} latex={latex} />)}</span></p>}
    </ToolPanel>
  );
}
