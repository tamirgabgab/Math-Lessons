import { useEffect, useState } from "react";
import { draggable } from "../board/drag";
import type { Step } from "../linalg/answers";
import { MathView } from "../math/MathView";
import { ParaView } from "../para/ParaView";
import { answersHidden } from "../settings";
import { Icon } from "../ui/icons";
import type { LibraryItem } from "./types";

/** The way to a formula, a line at a time. Every line is covered until it's clicked, as answers are. */
export function OriginSteps({ item, onInsert }: { item: LibraryItem; onInsert: (item: LibraryItem) => void }) {
  const [steps, setSteps] = useState<readonly Step[]>([]);
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    let here = true;
    void import("./origins").then(({ originOf }) => {
      if (!here) return;
      const found = originOf(item.id);
      setSteps(found);
      setSeen(answersHidden() ? 0 : found.length);
    });
    return () => {
      here = false;
    };
  }, [item.id]);

  const title = `מאיפה זה בא: ${item.title}`;
  const line = (s: Step): LibraryItem => ({ ...item, title, body: s.latex ?? "" });
  const all = (): LibraryItem => ({ ...item, title, kind: "method", body: `**${title}**\n${steps.map((s) => `${s.why}:\n$$${s.latex}$$`).join("\n")}` });
  return (
    <section className="origin" aria-label={title}>
      {seen > 0 && (
        <ol className="lin-steps">
          {steps.slice(0, seen).map((s, i) => (
            <li key={i} {...draggable(() => onInsert(line(s)))}>
              <p className="tool-hint"><ParaView source={s.why ?? ""} fontSize={13} /></p>
              <div className="origin-line">
                <div className="lin-formula" dir="ltr"><MathView latex={s.latex ?? ""} fontSize={15} /></div>
                <button className="icon-btn small" onClick={() => onInsert(line(s))} title="הוסף את השורה ללוח" aria-label={`הוסף ללוח את שורה ${i + 1}`}><Icon name="plus" size={15} /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {seen < steps.length && (
        <button className="answer-hidden" onClick={() => setSeen(seen + 1)}>{seen ? "השורה הבאה" : "השורה הראשונה"} ({seen + 1} מתוך {steps.length})</button>
      )}
      <div className="origin-actions">
        {seen < steps.length && <button className="btn small" onClick={() => setSeen(steps.length)}>הצג הכול</button>}
        {seen > 0 && <button className="btn small" onClick={() => setSeen(0)}>הסתר</button>}
        <button className="btn small" disabled={!steps.length} onClick={() => onInsert(all())} title="מוסיף את כל השורות עם ההסברים, כפסקה אחת"><Icon name="plus" size={14} /> הכול ללוח</button>
      </div>
    </section>
  );
}
