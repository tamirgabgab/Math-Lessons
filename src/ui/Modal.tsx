import { useEffect, useRef, type ReactNode } from "react";
import { Icon } from "./icons";

/** Dialog frame: Esc and a click outside close it, Tab stays inside, focus returns when it closes. */
export function Modal({
  title,
  onClose,
  children,
  footer,
  className = "",
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const box = ref.current!;
    if (!box.contains(document.activeElement)) {
      (box.querySelector<HTMLElement>("[data-autofocus], .modal-body input, .modal-body textarea, .modal-body select, .modal-body button") ?? box).focus();
    }
    const onKey = (e: KeyboardEvent) => {
      // only the top dialog reacts
      const dialogs = document.querySelectorAll(".modal");
      if (dialogs[dialogs.length - 1] !== box) return;
      if ((e.target as HTMLElement).closest?.("[data-keys]")) return; // a new shortcut is being chosen, and every key is for it
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === "Tab") {
        const items = [...box.querySelectorAll<HTMLElement>("button, input, select, textarea, a[href], [tabindex='0']")].filter(
          (el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null,
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      before?.focus?.();
    };
  }, []);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} className={`modal ${className}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="סגור" title="סגור (Esc)"><Icon name="close" /></button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}
