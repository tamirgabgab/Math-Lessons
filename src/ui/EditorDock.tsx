import type { ReactNode } from "react";
import { Icon } from "./icons";
import { editorStyle, PanelEdge, type EditorHeight } from "./PanelEdge";

export const FONT_SIZES = [
  { label: "קטן", value: 18 },
  { label: "רגיל", value: 22 },
  { label: "בינוני", value: 28 },
  { label: "גדול", value: 40 },
  { label: "ענק", value: 56 },
];

export const COLORS = [
  { value: "#1e1e1e", name: "שחור" },
  { value: "#1971c2", name: "כחול" },
  { value: "#e03131", name: "אדום" },
  { value: "#2f9e44", name: "ירוק" },
  { value: "#9c36b5", name: "סגול" },
  { value: "#f08c00", name: "כתום" },
];

/** Editor panel under the board: the board stays visible while writing. `height`: the setting that its upper edge changes. */
export function EditorDock({ title, tools, height, onClose, children, className = "" }: { title: string; tools?: ReactNode; height: EditorHeight; onClose: () => void; children: ReactNode; className?: string }) {
  return (
    <section
      className={`editor-dock ${className}`}
      aria-label={title}
      style={editorStyle(height)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && !e.defaultPrevented) {
          e.preventDefault();
          onClose();
        }
        e.stopPropagation();
      }}
    >
      <PanelEdge of={height} title="גובה העורך" />
      <header className="editor-head">
        <h2>{title}</h2>
        {tools}
        <button className="icon-btn" onClick={onClose} aria-label="סגור את העורך" title="סגור (Esc)"><Icon name="close" /></button>
      </header>
      {children}
    </section>
  );
}

export function SizeAndColor({
  fontSize,
  color,
  onSize,
  onColor,
}: {
  fontSize: number;
  color: string;
  onSize: (v: number) => void;
  onColor: (v: string) => void;
}) {
  return (
    <>
      <select aria-label="גודל" title="גודל" value={fontSize} onChange={(e) => onSize(Number(e.target.value))}>
        {(FONT_SIZES.some((s) => s.value === fontSize) ? FONT_SIZES : [...FONT_SIZES, { label: `גודל ${fontSize}`, value: fontSize }].sort((a, b) => a.value - b.value)).map((s) => (
          <option key={s.value} value={s.value}>{s.label}</option>
        ))}
      </select>
      <div className="swatches" role="radiogroup" aria-label="צבע">
        {(COLORS.some((c) => c.value === color) ? COLORS : [...COLORS, { value: color, name: "הצבע שלך" }]).map((c) => (
          <button
            key={c.value}
            role="radio"
            aria-checked={c.value === color}
            className={`swatch ${c.value === color ? "selected" : ""}`}
            style={{ background: c.value }}
            onClick={() => onColor(c.value)}
            aria-label={c.name}
            title={c.name}
          />
        ))}
      </div>
    </>
  );
}
