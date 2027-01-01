import { useCallback, useEffect, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { loadSetting, saveSetting } from "../settings";
import { Icon } from "../ui/icons";
import { Menu, type MenuItem, type MenuSection } from "../ui/Menu";
import { keepFocus, leaveField, pressUndo } from "./overlay";
import { ACTIONS, keysOf, SHAPES, withKeys, type Shape } from "./keys";
import { PenEdit } from "./PenEdit";
import { dotSize, penAt, pens, type Pen } from "./pens";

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
  onClear,
  onLaser,
  temp,
  onDraw,
  onShape,
  instruments,
  onInstruments,
  stamps,
  onStudent,
  children,
}: {
  api: ExcalidrawImperativeAPI | null;
  onSelect: () => void;
  onPen: (pen: Pen) => void;
  onMarker: () => void;
  onEraser: () => void;
  onClear: () => void;
  onLaser: () => void;
  /** The pen whose marks aren't kept is in the hand. */
  temp: boolean;
  /** A tool for what is already drawn. */
  onDraw: (id: "fill" | "trim" | "dimension" | "temp") => void;
  onShape: (shape: Shape) => void;
  /** The ruler, the compass and the protractor are out. */
  instruments: boolean;
  onInstruments: () => void;
  stamps: MenuSection[];
  onStudent: () => void;
  children?: ReactNode;
}) {
  const [active, setActive] = useState("selection");
  const [locked, setLocked] = useState(false);
  const last = loadSetting("lastShape");
  const [shape, setShape] = useState<Shape>(remembered(last) ? last : "rectangle");

  /** The pen that is being changed. */
  const [editing, setEditing] = useState<{ index: number; anchor: DOMRect } | null>(null);
  const edit = (index: number, e: MouseEvent) => setEditing({ index, anchor: e.currentTarget.getBoundingClientRect() });
  const closeEdit = useCallback(() => setEditing(null), []);

  useEffect(() => {
    if (!api) return;
    const read = () => {
      const s = api.getAppState();
      const tool = s.activeTool.type;
      setLocked(s.activeTool.locked);
      // also when it was chosen with a key
      if (remembered(tool)) setShape(tool);
      setActive(tool !== "freedraw" ? tool : s.currentItemOpacity < 100 ? "marker" : `pen${penAt(pens(), s.currentItemStrokeColor, s.currentItemStrokeWidth)}`);
    };
    read();
    return api.onChange(read);
  }, [api]);
  useEffect(() => {
    if (loadSetting("lastShape") !== shape) saveSetting("lastShape", shape);
  }, [shape]);

  const button = (id: string, title: string, onClick: (e: MouseEvent) => void, content: ReactNode, more?: ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button key={id} className={`icon-btn ${active === id ? "on" : ""}`} aria-pressed={active === id} title={title} aria-label={title} onMouseDown={leaveField} onClick={onClick} {...more}>
      {content}
    </button>
  );

  /** One of the two ways of a tool. Choosing it takes the tool too. */
  const choice = (key: "selectLasso" | "eraserPart", value: boolean, run: () => void, item: Omit<MenuItem, "onSelect">): MenuItem => ({ ...item, on: loadSetting(key) === value, onSelect: () => { saveSetting(key, value); run(); } });

  return (
    <div className="pen-bar" role="toolbar" aria-label="עטים">
      <span className="pen-pair">
        {button("selection", withKeys("בחירה והזזה", "select"), onSelect, <Icon name={loadSetting("selectLasso") ? "lasso" : "cursor"} />)}
        <Menu
          name="selection" title="איך בוחרים כמה פריטים" className="icon-btn narrow" button={<Icon name="up" size={14} />}
          sections={[{ items: [
            choice("selectLasso", false, onSelect, { id: "box", label: "מלבן", description: "גוררים מלבן מסביב לפריטים", icon: "cursor" }),
            choice("selectLasso", true, onSelect, { id: "free", label: "חופשית", description: "מקיפים את הפריטים בקו ביד. נבחר מה שרובו בתוך הקו", icon: "lasso" }),
          ] }]}
        />
      </span>
      <span className="divider" />
      {pens().map((pen, i) => {
        const title = `עט ${NAMES[pen.color] ?? `${i + 1}, בצבע שלך`}`;
        const size = dotSize(pen.width);
        return button(`pen${i}`, title, (e) => (active === `pen${i}` ? edit(i, e) : onPen(pen)), <span className={`pen-dot ${pen.line}`} style={{ background: pen.color, width: size, height: size }} />, {
          title: `${title}. לחיצה ימנית, או עוד לחיצה כשהוא נבחר: צבע, עובי וסוג הקו`,
          onContextMenu: (e) => { e.preventDefault(); onPen(pen); edit(i, e); },
        });
      })}
      {editing && <PenEdit {...editing} onPen={onPen} onClose={closeEdit} />}
      {button("marker", withKeys("מרקר", "marker"), onMarker, <Icon name="marker" />)}
      <span className="pen-pair">
        {button("eraser", withKeys("מחק", "eraser"), onEraser, <Icon name="eraser" />)}
        <Menu
          name="eraser" title="איך המחק מוחק" className="icon-btn narrow" button={<Icon name="up" size={14} />}
          sections={[{ items: [
            choice("eraserPart", false, onEraser, { id: "whole", label: "קו שלם", description: "נגיעה מוחקת את כל הקו או הפריט", icon: "eraser" }),
            choice("eraserPart", true, onEraser, { id: "part", label: "רק מה שעוברים עליו", description: "קו נחתך, וחץ או צורה נמחקים שלמים. משוואות ופסקאות לא נמחקות", icon: "eraser" }),
          ] }, { items: [{ id: "clear", label: ACTIONS.clearInk.title, description: "כל מה שצויר ביד בעמוד, או רק על הפריטים המסומנים", icon: "trash", shortcut: keysOf("clearInk"), onSelect: onClear }] }]}
        />
      </span>
      {button("laser", withKeys("מצביע לייזר", "laser"), onLaser, <Icon name="laser" />)}
      {/* with the bar of Excalidraw on the screen the shapes are there */}
      {!loadSetting("shapesBar") && (
        <span className="pen-pair">
          {button(shape, withKeys(ACTIONS[shape].title, shape), () => onShape(shape), <Icon name={ACTIONS[shape].icon} />)}
          <Menu
            name="shapes" title="צורות" className={`icon-btn narrow ${temp || active === "hand" || active === "image" ? "on" : ""}`} button={<Icon name="up" size={14} />}
            sections={[
              { items: SHAPES.map((id) => ({ id, label: ACTIONS[id].title, description: ACTIONS[id].about, icon: ACTIONS[id].icon, shortcut: keysOf(id), on: active === id, onSelect: () => onShape(id) })) },
              { items: [...(["fill", "trim", "dimension", "temp"] as const).map((id) => ({ id, icon: ACTIONS[id].icon, label: ACTIONS[id].title, description: ACTIONS[id].about, shortcut: keysOf(id), on: id === "temp" && temp, onSelect: () => onDraw(id) })), { id: "locked", icon: locked ? "lock" : "unlock", label: "להישאר בצורה אחרי הציור", description: "כדי לצייר כמה צורות ברצף", on: locked, onSelect: () => { const tool = api?.getAppState().activeTool; if (api && tool && tool.type !== "custom") api.setActiveTool({ type: tool.type === "selection" ? shape : tool.type, locked: !locked } as Parameters<typeof api.setActiveTool>[0]); } }] },
            ]}
          />
        </span>
      )}
      <button className={`icon-btn ${instruments ? "on" : ""}`} aria-pressed={instruments} title={withKeys("סרגל, מחוגה ומד־זווית", "tool:instruments")} aria-label="מכשירי שרטוט" onClick={onInstruments}><Icon name="ruler" /></button>
      <Menu name="stamps" title={withKeys("חותמות: ליד השורה המסומנת, או בלחיצה על הלוח", "stamps")} className="icon-btn" button={<Icon name="stamp" />} sections={stamps} />
      <button className="icon-btn" title={withKeys("עט לתלמיד: כותב בצבע משלו, ושאר הלוח נעול", "student")} aria-label="עט לתלמיד" onClick={onStudent}><Icon name="user" /></button>
      <span className="divider" />
      <button className="icon-btn" title="בטל (Ctrl+Z)" aria-label="בטל" onMouseDown={keepFocus} onClick={() => pressUndo()}><Icon name="undo" /></button>
      <button className="icon-btn" title="החזר (Ctrl+Shift+Z)" aria-label="החזר" onMouseDown={keepFocus} onClick={() => pressUndo(true)}><Icon name="redo" /></button>
      {children}
    </div>
  );
}
