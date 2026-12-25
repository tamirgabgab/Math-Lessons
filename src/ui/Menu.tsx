import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./icons";

export interface MenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: IconName;
  shortcut?: string;
  disabled?: boolean;
  onSelect: () => void;
}
export interface MenuSection {
  title?: string;
  items: MenuItem[];
}

/**
 * A button with a dropdown. The menu is rendered into <body> with fixed positioning,
 * so the top bar can't clip it. Arrow keys move, Enter picks, Esc closes.
 */
export function Menu({
  button,
  title,
  className = "tool-btn",
  sections,
  wide = false,
}: {
  button: ReactNode;
  title: string;
  className?: string;
  sections: MenuSection[];
  /** Two columns, for long menus. */
  wide?: boolean;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const open = anchor !== null;

  const close = (refocus = true) => {
    setAnchor(null);
    if (refocus) buttonRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const items = () => [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? [])];
    items()[0]?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const all = items();
        const i = all.indexOf(document.activeElement as HTMLButtonElement);
        all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length]?.focus();
      } else if (e.key === "Tab") close();
      else e.stopPropagation(); // board shortcuts stay quiet while a menu is open
    };
    const onResize = () => close(false);
    window.addEventListener("resize", onResize);
    window.addEventListener("keydown", onKey, true);
    return () => {
      window.removeEventListener("resize", onResize);
      window.removeEventListener("keydown", onKey, true);
    };
  }, [open]);

  // keep the menu inside the window whichever side the button is on
  const place = (r: DOMRect) =>
    r.right > 340 ? { right: window.innerWidth - r.right } : { left: Math.max(8, r.left) };

  // a button at the bottom of the screen opens its menu upwards
  const vertical = (r: DOMRect) => (r.top > window.innerHeight / 2 ? { top: "auto", bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 });

  return (
    <>
      <button
        ref={buttonRef}
        className={className}
        title={title}
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setAnchor(open ? null : buttonRef.current!.getBoundingClientRect())}
      >
        {button}
      </button>
      {open &&
        createPortal(
          <>
            <div className="menu-overlay" onClick={() => close(false)} />
            <div ref={listRef} className={`dropdown ${wide ? "wide" : ""}`} role="menu" dir="rtl" style={{ position: "fixed", ...vertical(anchor), ...place(anchor) }}>
              {sections.map((s, i) => (
                <div key={s.title ?? i} className="dropdown-section">
                  {s.title && <div className="dropdown-group">{s.title}</div>}
                  {s.items.map((item) => (
                    <button
                      key={item.id}
                      role="menuitem"
                      disabled={item.disabled}
                      onClick={() => {
                        close(false);
                        item.onSelect();
                      }}
                    >
                      {item.icon && <Icon name={item.icon} />}
                      <span className="dropdown-label">
                        {item.label}
                        {item.description && <small>{item.description}</small>}
                      </span>
                      {item.shortcut && <kbd dir="ltr">{item.shortcut}</kbd>}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
