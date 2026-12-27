import { useEffect, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { VectorSpec } from "../vectors/components";
import { toast } from "../ui/dialogs";
import { boxOf } from "./units";
import { useBarPlace } from "./useBarPlace";
import { useBoardFocus } from "./useParts";
import { clearArrow, resolveArrow, specFor, vectorOf } from "./vectorActions";

const FIELDS = [
  { key: "name", label: "שם", hint: "F" },
  { key: "size", label: "גודל", hint: "10 N" },
  { key: "angle", label: "זווית", hint: "α או 30" },
  { key: "tilt", label: "הטיית הצירים", hint: "0" },
] as const;

/** What is known about an arrow that was drawn. Enter draws its components. */
export function VectorBar({ api, id, onClose }: { api: ExcalidrawImperativeAPI; id: string; onClose: () => void }) {
  const ref = useRef<HTMLFormElement>(null);
  const find = () => api.getSceneElements().find((el) => el.id === id);
  const [spec, setSpec] = useState<VectorSpec>(() => specFor(api, find()));
  /** With tilted axes an arrow that goes straight down has the angle of the plane with the y axis. */
  const [chosen, setChosen] = useState(() => Boolean(vectorOf(find())));
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const check = () => {
      const s = api.getAppState();
      if (!s.selectedElementIds[id] || !find() || s.activeTool.type !== "selection") close.current();
    };
    check(); // the page may have changed under the bar
    return api.onChange(check);
  }, [api, id]);
  useBoardFocus();
  useBarPlace(api, ref, () => { const el = find(); return el ? boxOf([el]) : null; });

  const el = find();
  if (!el) return null;
  const upright = el.width < el.height * 0.15;
  const from = chosen ? spec.from : spec.tilt.trim() && Number(spec.tilt) !== 0 && upright ? "y" : spec.from;
  const run = (change: () => void) => {
    try {
      change();
      onClose();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  return (
    <form
      ref={ref}
      className="context-bar substitute-bar vector-bar"
      aria-label="רכיבים של חץ"
      onSubmit={(e) => { e.preventDefault(); run(() => resolveArrow(api, el, { ...spec, from })); }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="row">
        {FIELDS.map(({ key, label, hint }) => (
          <label key={key}>
            {label}
            <input dir="ltr" autoFocus={key === "size"} placeholder={hint} value={spec[key]} onChange={(e) => setSpec({ ...spec, [key]: e.target.value })} />
          </label>
        ))}
        <label>
          הזווית עם
          <select value={from} onChange={(e) => { setChosen(true); setSpec({ ...spec, from: e.target.value as "x" | "y" }); }}>
            <option value="x">ציר x</option>
            <option value="y">ציר y</option>
          </select>
        </label>
      </div>
      <div className="row">
        <button type="submit">צייר רכיבים</button>
        {vectorOf(el) && <button type="button" onClick={() => run(() => clearArrow(api, el))}>הסר רכיבים</button>}
        <button type="button" onClick={onClose}>ביטול</button>
      </div>
      <p className="muted small">אפשר להשאיר ריק: בלי גודל הרכיבים נכתבים באותיות, ובלי זווית כתוב α. זווית במספר מסובבת את החץ. במישור משופע כותבים את הזווית שלו בהטיה, ומינוס כשהוא יורד ימינה.</p>
    </form>
  );
}
