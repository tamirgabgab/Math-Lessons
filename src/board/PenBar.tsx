import { useEffect, useState, type ReactNode } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting, saveSetting } from "../settings";
import { Icon } from "../ui/icons";
import { Menu, type MenuSection } from "../ui/Menu";
import { keepFocus, pressUndo } from "./overlay";
import { ACTIONS, keysOf, SHAPES, withKeys, type Shape } from "./keys";

const NAMES: Record<string, string> = { "#1e1e1e": "שחור", "#1971c2": "כחול", "#e03131": "אדום", "#2f9e44": "ירוק" };

/** What the button of the shapes remembers. A picture opens a window, and the hand isn't a shape. */
const remembered = (tool: string): tool is Shape => SHAPES.includes(tool as Shape) && tool !== "image" && tool !== "hand";

/** Pens, marker, eraser, laser, shapes and the drawing instruments in one click. Always in the same place, also while presenting. */
export function PenBar({
  api,
  onSelect,
  onPen,
  onMarker,
  onEraser,
  onLaser,
  onShape,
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
  onShape: (shape: Shape) => void;
  /** The ruler, the compass and the protractor are out. */
  instruments: boolean;
  onInstruments: () => void;
  stamps: MenuSection[];
  children?: ReactNode;
}) {
  const [active, setActive] = useState("selection");
  const [locked, setLocked] = useState(false);
  const last = loadSetting("lastShape");
  const [shape, setShape] = useState<Shape>(remembered(last) ? last : "rectangle");

  useEffect(() => {
    if (!api) return;
    const read = () => {
      const s = api.getAppState();
      const tool = s.activeTool.type;
      setLocked(s.activeTool.locked);
      // also when it was chosen with a key
      if (remembered(tool)) setShape(tool);
      setActive(tool !== "freedraw" ? tool : s.currentItemOpacity < 100 ? "marker" : `pen${s.currentItemStrokeColor}`);
    };
    read();
    return api.onChange(read);
  }, [api]);
  useEffect(() => {
    if (loadSetting("lastShape") !== shape) saveSetting("lastShape", shape);
  }, [shape]);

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
      {/* with the bar of Excalidraw on the screen the shapes are there */}
      {!loadSetting("shapesBar") && (
        <span className="pen-pair">
          {button(shape, withKeys(ACTIONS[shape].title, shape), () => onShape(shape), <Icon name={ACTIONS[shape].icon} />)}
          <Menu
            name="shapes" title="צורות" className={`icon-btn narrow ${active === "hand" || active === "image" ? "on" : ""}`} button={<Icon name="up" size={14} />}
            sections={[
              { items: SHAPES.map((id) => ({ id, label: ACTIONS[id].title, description: ACTIONS[id].about, icon: ACTIONS[id].icon, shortcut: keysOf(id), on: active === id, onSelect: () => onShape(id) })) },
              { items: [{ id: "locked", icon: locked ? "lock" : "unlock", label: "להישאר בצורה אחרי הציור", description: "כדי לצייר כמה צורות ברצף", on: locked, onSelect: () => { const tool = api?.getAppState().activeTool; if (api && tool && tool.type !== "custom") api.setActiveTool({ type: tool.type === "selection" ? shape : tool.type, locked: !locked } as Parameters<typeof api.setActiveTool>[0]); } }] },
            ]}
          />
        </span>
      )}
      <button className={`icon-btn ${instruments ? "on" : ""}`} aria-pressed={instruments} title={withKeys("סרגל, מחוגה ומד־זווית", "tool:instruments")} aria-label="מכשירי שרטוט" onClick={onInstruments}><Icon name="ruler" /></button>
      <Menu name="stamps" title={withKeys("חותמות: ליד השורה המסומנת, או בלחיצה על הלוח", "stamps")} className="icon-btn" button={<Icon name="stamp" />} sections={stamps} />
      <span className="divider" />
      <button className="icon-btn" title="בטל (Ctrl+Z)" aria-label="בטל" onMouseDown={keepFocus} onClick={() => pressUndo()}><Icon name="undo" /></button>
      <button className="icon-btn" title="החזר (Ctrl+Shift+Z)" aria-label="החזר" onMouseDown={keepFocus} onClick={() => pressUndo(true)}><Icon name="redo" /></button>
      {children}
    </div>
  );
}
