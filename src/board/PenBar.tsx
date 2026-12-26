import { useEffect, useState, type ReactNode } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { Icon } from "../ui/icons";

export const PEN_COLORS = [
  { value: "#1e1e1e", name: "שחור" },
  { value: "#1971c2", name: "כחול" },
  { value: "#e03131", name: "אדום" },
  { value: "#2f9e44", name: "ירוק" },
];

/** Pens, marker, eraser, laser and the drawing instruments in one click. Always in the same place, also while presenting. */
export function PenBar({
  api,
  onSelect,
  onPen,
  onMarker,
  onEraser,
  onLaser,
  instruments,
  onInstruments,
  children,
}: {
  api: ExcalidrawImperativeAPI | null;
  onSelect: () => void;
  onPen: (color: string) => void;
  onMarker: () => void;
  onEraser: () => void;
  onLaser: () => void;
  /** The ruler, the compass and the protractor are out. */
  instruments: boolean;
  onInstruments: () => void;
  children?: ReactNode;
}) {
  const [active, setActive] = useState("selection");

  useEffect(() => {
    if (!api) return;
    const read = () => {
      const s = api.getAppState();
      const tool = s.activeTool.type;
      setActive(tool !== "freedraw" ? tool : s.currentItemOpacity < 100 ? "marker" : `pen${s.currentItemStrokeColor}`);
    };
    read();
    return api.onChange(read);
  }, [api]);

  const button = (id: string, title: string, onClick: () => void, content: ReactNode) => (
    <button className={`icon-btn ${active === id ? "on" : ""}`} aria-pressed={active === id} title={title} aria-label={title} onClick={onClick}>
      {content}
    </button>
  );

  return (
    <div className="pen-bar" role="toolbar" aria-label="עטים">
      {button("selection", "בחירה והזזה (V)", onSelect, <Icon name="cursor" />)}
      <span className="divider" />
      {PEN_COLORS.map((c) => (
        <span key={c.value} className="pen-slot">
          {button(`pen${c.value}`, `עט ${c.name}`, () => onPen(c.value), <span className="pen-dot" style={{ background: c.value }} />)}
        </span>
      ))}
      {button("marker", "מרקר (U)", onMarker, <Icon name="marker" />)}
      {button("eraser", "מחק (E)", onEraser, <Icon name="eraser" />)}
      {button("laser", "מצביע לייזר (K)", onLaser, <Icon name="laser" />)}
      <button className={`icon-btn ${instruments ? "on" : ""}`} aria-pressed={instruments} title="סרגל, מחוגה ומד־זווית (Alt+R)" aria-label="מכשירי שרטוט" onClick={onInstruments}><Icon name="ruler" /></button>
      {children}
    </div>
  );
}
