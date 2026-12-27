import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { useSettingsVersion } from "../useSettings";
import { Icon } from "./icons";
import { PanelEdge, panelStyle } from "./PanelEdge";

/** Something to say at the top of whatever tool is open. */
export const PanelNote = createContext<string | null>(null);

/** Side panel for a tool. The board stays visible and usable next to it. */
export function ToolPanel({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  const note = useContext(PanelNote);
  useSettingsVersion();
  useEffect(() => {
    const box = ref.current!;
    if (!box.contains(document.activeElement)) box.querySelector<HTMLElement>(".tool-body input, .tool-body math-field, .tool-body select, .tool-body button")?.focus();
  }, []);
  return (
    <aside
      ref={ref}
      className="tool-panel"
      style={panelStyle("toolWidth")}
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <PanelEdge of="toolWidth" title="רוחב פאנל הכלים" />
      <header className="tool-head">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={onClose} title="סגור את הכלי (Esc)" aria-label="סגור את הכלי"><Icon name="close" size={16} /></button>
      </header>
      <div className="tool-body">
        {note && <p className="tool-hint">{note}</p>}
        {children}
      </div>
      {footer && <footer className="tool-foot">{footer}</footer>}
    </aside>
  );
}
