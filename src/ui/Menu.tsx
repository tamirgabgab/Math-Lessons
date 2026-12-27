import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "./icons";

export interface MenuItem {
  id: string;
  label: string;
  description?: string;
  icon?: IconName;
  shortcut?: string;
  disabled?: boolean;
  /** One of a few choices, and this is the one that holds now. */
  on?: boolean;
  /** A star beside the item, for keeping it at the top. */
  star?: { on: boolean; toggle: () => void };
  onSelect: () => void;
}
export interface MenuSection {
  title?: string;
  items: MenuItem[];
  /** A short row of names, of items that are also in another section. It isn't searched. */
  chips?: boolean;
}

/**
 * What is left of a menu while searching: every word has to be in the item or in the title of its section.
 * Items whose own name fits come first, because Enter opens the first one.
 */
export function filterSections(sections: MenuSection[], query: string): MenuSection[] {
  const plain = (s: string) => s.toLowerCase().replace(/["'״׳\-]/g, "");
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return sections;
  const fits = (text: string) => words.every((w) => plain(text).includes(w));
  const named = (items: MenuSection["items"]) => items.filter((i) => fits(i.label));
  return sections
    .filter((s) => !s.chips)
    .map((s) => ({ ...s, items: s.items.filter((i) => fits(`${i.label} ${i.description ?? ""} ${s.title ?? ""}`)) }))
    .filter((s) => s.items.length)
    .map((s) => ({ ...s, items: [...named(s.items), ...s.items.filter((i) => !fits(i.label))] }))
    .sort((x, y) => Number(named(y.items).length > 0) - Number(named(x.items).length > 0));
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
  tabs = false,
  search,
  name,
}: {
  button: ReactNode;
  title: string;
  className?: string;
  sections: MenuSection[];
  /** For a long menu: every section is a tab, and what an item does is written at the bottom. */
  tabs?: boolean;
  /** Shows a search field with this label at the top. */
  search?: string;
  /** For opening the menu from the keyboard. */
  name?: string;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<DOMRect | null>(null);
  const open = anchor !== null;
  return (
    <>
      <button
        ref={buttonRef}
        data-menu={name}
        className={className}
        title={title}
        aria-label={title}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setAnchor(open ? null : buttonRef.current!.getBoundingClientRect())}
      >
        {button}
      </button>
      {open && (
        <Dropdown
          anchor={anchor}
          sections={sections}
          tabs={tabs}
          search={search}
          onClose={(refocus) => {
            setAnchor(null);
            if (refocus) buttonRef.current?.focus();
          }}
        />
      )}
    </>
  );
}

const TABS_WIDTH = 680;

/** The menu itself, under a button or at a point of the screen. `onClose` says if the keyboard should go back to where it was. */
export function Dropdown({ anchor, sections, tabs = false, search, label, onClose }: {
  anchor: DOMRect;
  sections: MenuSection[];
  tabs?: boolean;
  search?: string;
  label?: string;
  onClose: (refocus: boolean) => void;
}) {
  const listRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const found = filterSections(sections, query);
  // while searching the tabs are out of the way, and everything that fits is in one list
  const titles = tabs && !query.trim() ? sections.filter((s) => !s.chips).map((s) => s.title ?? "") : [];
  const [chosen, setTab] = useState<string | null>(null);
  const tab = chosen !== null && titles.includes(chosen) ? chosen : titles[0];
  const [about, setAbout] = useState("");
  const openTab = (title: string) => {
    setTab(title);
    setAbout("");
  };
  const latest = useRef(onClose);
  latest.current = onClose;
  const close = (refocus = true) => latest.current(refocus);

  useEffect(() => {
    const items = () => [...(listRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled):not(.menu-star):not(.menu-tab)") ?? [])];
    (listRef.current?.querySelector("input") ?? items()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        const inTabs = document.activeElement?.closest(".menu-tabs");
        const all = inTabs ? [...inTabs.querySelectorAll<HTMLButtonElement>("button")] : items();
        const i = all.indexOf(document.activeElement as HTMLButtonElement);
        if (i === -1) all[e.key === "ArrowDown" ? 0 : all.length - 1]?.focus();
        else all[(i + (e.key === "ArrowDown" ? 1 : -1) + all.length) % all.length].focus();
      } else if (e.key === "ArrowLeft" && document.activeElement?.closest(".menu-tabs")) {
        e.preventDefault();
        e.stopPropagation();
        listRef.current?.querySelector<HTMLElement>(".menu-list [role=menuitem]")?.focus();
      } else if (e.key === "ArrowRight" && document.activeElement?.matches(".menu-list [role=menuitem]") && listRef.current?.querySelector(".menu-tab.on")) {
        // the tabs are on the right of the list
        e.preventDefault();
        e.stopPropagation();
        listRef.current.querySelector<HTMLElement>(".menu-tab.on")!.focus();
      } else if ((e.key === "ArrowLeft" || e.key === "ArrowRight") && document.activeElement?.closest(".menu-row")) {
        e.preventDefault();
        e.stopPropagation();
        const row = document.activeElement.closest(".menu-row")!;
        (row.querySelector<HTMLElement>(e.key === "ArrowLeft" ? ".menu-star" : "[role=menuitem]") ?? row.querySelector<HTMLElement>("button"))?.focus();
      } else if (e.key === "Enter" && document.activeElement instanceof HTMLInputElement) {
        e.preventDefault();
        e.stopPropagation();
        items()[0]?.click();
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
  }, []);

  // a menu at a point is as long as it is, and moves up when it doesn't fit under the point
  const point = anchor.width === 0;
  useLayoutEffect(() => {
    const list = listRef.current;
    if (point && list) list.style.top = `${Math.max(8, Math.min(anchor.top, window.innerHeight - list.offsetHeight - 8))}px`;
  }, [anchor, point]);

  // keep the menu inside the window whichever side the button is on
  const width = Math.min(tabs ? TABS_WIDTH : 340, window.innerWidth - 16);
  const place = (r: DOMRect) =>
    r.right > 340 ? { right: Math.max(8, Math.min(window.innerWidth - r.right, window.innerWidth - width - 8)) } : { left: Math.max(8, r.left), right: "auto" };

  // a button at the bottom of the screen opens its menu upwards
  const vertical = (r: DOMRect) => (point ? { top: r.top } : r.top > window.innerHeight / 2 ? { top: "auto", bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 });

  const row = (item: MenuItem, chip = false) => {
    const button = (
      <button
        key={item.id}
        role="menuitem"
        disabled={item.disabled}
        className={item.on ? "on" : undefined}
        aria-current={item.on || undefined}
        title={chip && !tabs ? item.description : undefined}
        onClick={() => {
          close(false);
          item.onSelect();
        }}
        {...(tabs ? { onMouseEnter: () => setAbout(item.description ?? ""), onFocus: () => setAbout(item.description ?? "") } : {})}
      >
        {item.icon && <Icon name={item.icon} />}
        <span className="dropdown-label">
          {item.label}
          {item.description && !chip && !tabs && <small>{item.description}</small>}
        </span>
        {item.shortcut && !chip && <kbd dir="ltr">{item.shortcut}</kbd>}
      </button>
    );
    const { star } = item;
    if (!star || chip) return button;
    const label = `${star.on ? "הסר מהמועדפים" : "הוסף למועדפים"}: ${item.label}`;
    return (
      <div className="menu-row" key={item.id}>
        {button}
        <button className={`menu-star ${star.on ? "on" : ""}`} tabIndex={-1} aria-pressed={star.on} aria-label={label} title={label} onClick={star.toggle}><Icon name="star" size={16} /></button>
      </div>
    );
  };
  const section = (s: MenuSection, i: number, title = s.title) => (
    <div key={s.title ?? i} className={`dropdown-section ${s.chips ? "chips-row" : ""}`}>
      {title && <div className="dropdown-group">{title}</div>}
      {s.items.map((item) => row(item, s.chips))}
    </div>
  );

  return createPortal(
    <>
      <div className="menu-overlay" onClick={() => close(false)} />
      <div ref={listRef} className={`dropdown ${tabs ? "tabbed" : ""}`} role="menu" aria-label={label} dir="rtl" style={{ position: "fixed", ...vertical(anchor), ...place(anchor) }}>
        {search && (
          <label className="dropdown-search">
            <Icon name="search" size={16} />
            <input value={query} placeholder={search} aria-label={search} onChange={(e) => setQuery(e.target.value)} />
          </label>
        )}
        {found.length === 0 && <div className="dropdown-group">לא נמצא "{query.trim()}". אפשר לנסות מילה אחרת.</div>}
        {!tabs ? found.map((s, i) => section(s, i)) : (
          <>
            {found.filter((s) => s.chips).map((s, i) => section(s, i))}
            <div className="menu-body">
              {titles.length > 0 && (
                <div className="menu-tabs" role="tablist" aria-orientation="vertical" aria-label="נושאים">
                  {titles.map((title) => (
                    <button key={title} role="tab" aria-selected={title === tab} tabIndex={-1} className={`menu-tab ${title === tab ? "on" : ""}`} onClick={() => openTab(title)} onFocus={() => openTab(title)}>{title}</button>
                  ))}
                </div>
              )}
              <div className="menu-list">
                {found.filter((s) => !s.chips && (!titles.length || s.title === tab)).map((s, i) => section(s, i, titles.length ? "" : s.title))}
              </div>
            </div>
            <p className="menu-about" aria-live="polite">{about || "כאן כתוב מה הכלי עושה, כשהעכבר עליו."}</p>
          </>
        )}
      </div>
    </>,
    document.body,
  );
}
