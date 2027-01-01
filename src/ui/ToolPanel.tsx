import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { loadSetting, saveSetting } from "../settings";
import { useSettingsVersion } from "../useSettings";
import { Icon } from "./icons";
import { StayButton } from "./StayButton";
import { PanelEdge, panelStyle } from "./PanelEdge";
import { useFloating } from "./useFloating";

/** Something to say at the top of whatever tool is open. */
export const PanelNote = createContext<string | null>(null);

/** A tool can be a window over the board. The teacher window has no board. */
export const CanFloat = createContext(false);
const LEAST = { width: 320, height: 220 };

/** Side panel for a tool, or a window that is dragged by its head. The board stays visible and usable next to it. */
export function ToolPanel({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const note = useContext(PanelNote);
  useSettingsVersion();
  const canFloat = useContext(CanFloat);
  const floats = canFloat && loadSetting("toolFloats");
  const [frame, setFrame] = useState(() => loadSetting("toolWindow"));
  // the next tool opens in the same place
  const { box: ref, header, corner } = useFloating((next) => setFrame((now) => ({ ...now, ...next(now) })), floats, () => saveSetting("toolWindow", frame));
  useEffect(() => {
    const box = ref.current!;
    if (!box.contains(document.activeElement)) box.querySelector<HTMLElement>(".tool-body input, .tool-body math-field, .tool-body select, .tool-body button")?.focus();
  }, []);
  return (
    <aside
      ref={ref}
      className={`tool-panel ${floats ? "floats" : ""}`}
      style={floats ? { left: frame.x, top: frame.y, width: frame.width, height: frame.height } : panelStyle("toolWidth")}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      {!floats && <PanelEdge of="toolWidth" title="רוחב פאנל הכלים" />}
      <header className="tool-head" {...(floats ? header : {})}>
        <h2>{title}</h2>
        {canFloat && !floats && <StayButton />}
        {canFloat && (
          <button className="icon-btn" onClick={() => saveSetting("toolFloats", !floats)} title={floats ? "החזר לצד הלוח" : "פתח בחלון צף, והלוח נשאר ברוחב מלא"} aria-label={floats ? "החזר לצד הלוח" : "פתח בחלון צף"}>
            <Icon name={floats ? "columns" : "window"} size={16} />
          </button>
        )}
        <button className="icon-btn" onClick={onClose} title="סגור את הכלי (Esc)" aria-label="סגור את הכלי"><Icon name="close" size={16} /></button>
      </header>
      <div className="tool-body">
        {note && <p className="tool-hint">{note}</p>}
        {children}
      </div>
      {footer && <footer className="tool-foot">{footer}</footer>}
      {floats && <div {...corner(({ width, height }) => setFrame((now) => ({ ...now, width: Math.max(LEAST.width, width), height: Math.max(LEAST.height, height) })))} />}
    </aside>
  );
}
