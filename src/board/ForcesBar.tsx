import { useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { MathView } from "../math/MathView";
import { ParaView } from "../para/ParaView";
import { forceEquations, type Motion, type Motions } from "../vectors/forces";
import { useBarOn } from "./useBarOn";
import { drawnArrows } from "./vectorActions";

const CHOICES: Record<keyof Motions, [Motion, string][]> = {
  x: [[0, "שיווי משקל"], [1, "תאוצה →"], [-1, "תאוצה ←"]],
  y: [[0, "שיווי משקל"], [1, "תאוצה ↑"], [-1, "תאוצה ↓"]],
};

/** ΣF on each axis, for the forces that are selected. Enter writes the lines under the drawing. */
export function ForcesBar({ api, ids, onAdd, onClose }: { api: ExcalidrawImperativeAPI; ids: readonly string[]; onAdd: (lines: string[]) => void; onClose: () => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const [motions, setMotions] = useState<Motions>({ x: 0, y: 0 });
  const arrows = useBarOn(api, ref, ids, onClose);
  if (!arrows.length) return null;
  let done: ReturnType<typeof forceEquations> | null = null;
  let error = "";
  try {
    done = forceEquations(drawnArrows(arrows), motions);
  } catch (e) {
    error = (e as Error).message;
  }
  return (
    <form
      ref={ref}
      className="context-bar substitute-bar vector-bar"
      aria-label="משוואות כוחות"
      onSubmit={(e) => { e.preventDefault(); if (done) onAdd(done.lines); }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="row">
        {(["x", "y"] as const).map((axis) => (
          <label key={axis}>
            {`ציר ${axis}`}
            <select autoFocus={axis === "x"} value={motions[axis]} onChange={(e) => setMotions({ ...motions, [axis]: Number(e.target.value) as Motion })}>
              {CHOICES[axis].map(([value, name]) => <option key={value} value={value}>{name}</option>)}
            </select>
          </label>
        ))}
        <button type="submit" disabled={!done}>כתוב מתחת</button>
        <button type="button" onClick={onClose}>ביטול</button>
      </div>
      {done?.lines.map((latex) => <div key={latex} className="substitute-line" dir="ltr"><MathView latex={latex} fontSize={17} /></div>)}
      {done?.notes.map((n) => <p key={n} className="line-note small"><ParaView source={n} fontSize={13} /></p>)}
      <p className="muted small">{error || "הכיוון של התאוצה הוא הכיוון החיובי. בצירים מוטים x הוא לאורך המישור."}</p>
    </form>
  );
}
