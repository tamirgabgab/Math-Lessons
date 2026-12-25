import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons";

/** Side panel for a tool. The board stays visible and usable next to it. */
export function ToolPanel({ title, onClose, children, footer }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = ref.current!;
    if (!box.contains(document.activeElement)) box.querySelector<HTMLElement>(".tool-body input, .tool-body math-field, .tool-body select, .tool-body button")?.focus();
  }, []);
  return (
    <aside
      ref={ref}
      className="tool-panel"
      aria-label={title}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <header className="tool-head">
        <h2>{title}</h2>
        <button className="icon-btn" onClick={onClose} title="סגור את הכלי (Esc)" aria-label="סגור את הכלי"><Icon name="close" size={16} /></button>
      </header>
      <div className="tool-body">{children}</div>
      {footer && <footer className="tool-foot">{footer}</footer>}
    </aside>
  );
}
