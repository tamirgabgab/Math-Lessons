import { useMemo, useState } from "react";
import type { BoardRow } from "../graph/toBoard";
import { latexToSvg, svgToDataURL } from "../math/latexToSvg";
import { loadSetting, saveSetting } from "../settings";
import { Modal } from "../ui/Modal";

/** Which functions of a graph go to the board, and if a letter with a slider stays a letter. */
export function GraphRowsDialog({ rows, onInsert, onClose }: { rows: readonly BoardRow[]; onInsert: (latex: string[]) => void; onClose: () => void }) {
  const [off, setOff] = useState<ReadonlySet<string>>(new Set());
  const [values, setValues] = useState(() => loadSetting("graphValues"));
  const list = useMemo(
    () =>
      rows.map((row) => {
        const latex = (values && row.values) || row.letters;
        try {
          const { svg, width, height } = latexToSvg(latex, { fontSize: 20, color: "#1e1e1e" });
          return { id: row.id, latex, picture: { src: svgToDataURL(svg), width, height } };
        } catch {
          return { id: row.id, latex, picture: null };
        }
      }),
    [rows, values],
  );
  const chosen = list.filter((x) => x.picture && !off.has(x.id));
  const submit = () => {
    if (!chosen.length) return;
    if (rows.some((x) => x.values)) saveSetting("graphValues", values);
    onInsert(chosen.map((x) => x.latex));
    onClose();
  };

  return (
    <Modal
      title="מהגרף ללוח"
      onClose={onClose}
      className="graph-rows"
      footer={<><button className="btn primary" data-autofocus disabled={!chosen.length} onClick={submit}>{chosen.length === 1 ? "הוסף משוואה אחת" : `הוסף ${chosen.length} משוואות`}</button><button className="btn" onClick={onClose}>ביטול</button></>}
    >
      {rows.some((x) => x.values) && (
        <div className="field">
          <span id="graph-rows-how">אותיות שיש להן מחוון</span>
          <div className="seg" role="group" aria-labelledby="graph-rows-how">
            <button type="button" className={values ? "" : "on"} aria-pressed={!values} onClick={() => setValues(false)}>אותיות</button>
            <button type="button" className={values ? "on" : ""} aria-pressed={values} onClick={() => setValues(true)}>הערכים עכשיו</button>
          </div>
        </div>
      )}
      <ul>
        {list.map(({ id, latex, picture }) => (
          <li key={id}>
            <label>
              <input
                type="checkbox"
                disabled={!picture}
                checked={picture !== null && !off.has(id)}
                onChange={(e) => {
                  const next = new Set(off);
                  if (e.target.checked) next.delete(id);
                  else next.add(id);
                  setOff(next);
                }}
              />
              {picture ? <img className="math-img" src={picture.src} width={picture.width} height={picture.height} alt={latex} /> : <span className="muted small"><code dir="ltr">{latex}</code> אי אפשר לכתוב בלוח</span>}
            </label>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
