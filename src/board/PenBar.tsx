import { useEffect, useState, type ReactNode } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting } from "../settings";
import { Icon } from "../ui/icons";
import { Menu, type MenuSection } from "../ui/Menu";
import { withKeys } from "./keys";

const NAMES: Record<string, string> = { "#1e1e1e": "שחור", "#1971c2": "כחול", "#e03131": "אדום", "#2f9e44": "ירוק" };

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
  stamps,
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
  stamps: MenuSection[];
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
      {button("selection", withKeys("בחירה והזזה", "select"), onSelect, <Icon name="cursor" />)}
      <span className="divider" />
      {loadSetting("penColors").map((color, i) => (
        <span key={i} className="pen-slot">
          {button(`pen${color}`, `עט ${NAMES[color] ?? `${i + 1}, בצבע שלך`}`, () => onPen(color), <span className="pen-dot" style={{ background: color }} />)}
        </span>
      ))}
      {button("marker", withKeys("מרקר", "marker"), onMarker, <Icon name="marker" />)}
      {button("eraser", withKeys("מחק", "eraser"), onEraser, <Icon name="eraser" />)}
      {button("laser", withKeys("מצביע לייזר", "laser"), onLaser, <Icon name="laser" />)}
      <button className={`icon-btn ${instruments ? "on" : ""}`} aria-pressed={instruments} title={withKeys("סרגל, מחוגה ומד־זווית", "tool:instruments")} aria-label="מכשירי שרטוט" onClick={onInstruments}><Icon name="ruler" /></button>
      <Menu name="stamps" title={withKeys("חותמות: ליד השורה המסומנת, או בלחיצה על הלוח", "stamps")} className="icon-btn" button={<Icon name="stamp" />} sections={stamps} />
      {children}
    </div>
  );
}
