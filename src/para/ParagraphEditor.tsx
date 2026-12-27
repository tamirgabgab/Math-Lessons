import { pageFromHtml } from "../word/readHtml";
import { useEffect, useRef, useState } from "react";
import { svgToDataURL } from "../math/latexToSvg";
import type { SubmitMode } from "../math/EquationEditor";
import { BringBack, useUnsaved, type Closed } from "../board/closed";
import { EditorDock, SizeAndColor } from "../ui/EditorDock";
import { paraDefaults, type ParagraphValue } from "./insertParagraph";
import { parseParagraph } from "./parse";
import { renderParagraph } from "./renderParagraph";
import { useSlashMenu } from "./SlashMenu";

const WIDTHS = [
  { label: "צר", value: 420 },
  { label: "רגיל", value: 640 },
  { label: "רחב", value: 900 },
];

// the last choice is kept for the next paragraph
let last: { style: ReturnType<typeof paraDefaults>; from: string } | null = null;
/** The last choice, unless the settings were changed since then. */
const lastStyle = () => (last?.from === JSON.stringify(paraDefaults()) ? last.style : paraDefaults());

export function ParagraphEditor({
  initial,
  editing,
  unsaved,
  onSubmit,
  onCancel,
  onLost,
  onBringBack,
}: {
  initial?: Partial<ParagraphValue>;
  editing: boolean;
  onSubmit: (value: ParagraphValue, mode: SubmitMode) => void;
  onCancel: () => void;
  /** `initial` was typed before, and isn't on the board. */
  unsaved?: boolean;
  /** The editor was closed with something that isn't on the board. */
  onLost: (typed: Closed) => void;
  onBringBack: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [source, setSource] = useState(initial?.source ?? "");
  const [style, setStyle] = useState(() => {
    const start = lastStyle();
    return { fontSize: initial?.fontSize ?? start.fontSize, color: initial?.color ?? start.color, width: initial?.width ?? start.width };
  });
  const [preview, setPreview] = useState<{ url: string; width: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const slash = useSlashMenu({ ref, value: source, onChange: setSource, context: "para" });

  useEffect(() => {
    const t = setTimeout(() => {
      const el = ref.current;
      el?.focus();
      el?.setSelectionRange(el.value.length, el.value.length);
    }, 30);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      if (!source.trim()) {
        setPreview(null);
        setError(null);
        return;
      }
      try {
        const r = renderParagraph(parseParagraph(source), { ...style, pixelScale: 2 });
        setPreview({ url: svgToDataURL(r.svg), width: r.width });
        setError(null);
      } catch (e) {
        setError((e as Error).message); // the last good preview stays while a formula is half typed
      }
    }, 150);
    return () => clearTimeout(t);
  }, [source, style]);

  /** What is already on the board. */
  const known = useRef(unsaved ? "" : (initial?.source ?? "").trim());
  useUnsaved(() => (source.trim() && source.trim() !== known.current ? { kind: "para", value: { source, ...style } } : null), onLost);

  const submit = (mode: SubmitMode) => {
    if (!source.trim()) return setError("אין עדיין טקסט להוסיף");
    try {
      renderParagraph(parseParagraph(source), style);
    } catch (e) {
      return setError((e as Error).message);
    }
    last = { style, from: JSON.stringify(paraDefaults()) };
    onSubmit({ source: source.trim(), ...style }, mode);
    known.current = source.trim();
    if (mode === "next") {
      setSource("");
      ref.current?.focus();
    }
  };

  return (
    <EditorDock
      title={editing ? "עריכת פסקה" : "פסקה חדשה"}
      onClose={onCancel}
      tools={
        <>
          <span className="muted small">
            נוסחה בין <code dir="ltr">$ $</code> · סימנים ותבניות עם <code dir="ltr">/</code> · הדגשה עם <code dir="ltr">** **</code>
          </span>
          <BringBack kind="para" onClick={onBringBack} />
          <span className="spacer" />
          <SizeAndColor
            fontSize={style.fontSize}
            color={style.color}
            onSize={(fontSize) => setStyle((s) => ({ ...s, fontSize }))}
            onColor={(color) => setStyle((s) => ({ ...s, color }))}
          />
          <select aria-label="רוחב השורה" title="רוחב השורה" value={style.width} onChange={(e) => setStyle((s) => ({ ...s, width: Number(e.target.value) }))}>
            {WIDTHS.map((w) => (
              <option key={w.value} value={w.value}>{w.label}</option>
            ))}
          </select>
        </>
      }
    >
      <div className="para-body">
        <div className="slash-anchor">
          <textarea
            ref={ref}
            className="para-input"
            dir="rtl"
            aria-label="טקסט הפסקה"
            value={source}
            onChange={(e) => {
              setSource(e.target.value);
              slash.refresh();
            }}
            onPaste={(e) => {
              const word = pageFromHtml(e.clipboardData.getData("text/html"));
              if (!word) return;
              e.preventDefault();
              document.execCommand("insertText", false, word);
            }}
            onKeyDown={(e) => {
              if (slash.onKeyDown(e)) return;
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                submit(e.shiftKey ? "next" : "done");
              }
            }}
          />
          {slash.menu}
        </div>
        <div className="para-preview" aria-label="תצוגה מקדימה">
          {preview ? <img className="math-img" src={preview.url} alt="" style={{ width: preview.width }} /> : <span className="muted small">כאן מופיעה הפסקה כמו שתיראה בלוח</span>}
        </div>
      </div>
      <div className="editor-foot">
        {error && <span className="eq-error" role="alert">{error}</span>}
        <span className="spacer" />
        <button className="btn" onClick={() => submit("next")}>הוסף והמשך <kbd dir="ltr">Ctrl+Shift+Enter</kbd></button>
        <button className="btn primary" onClick={() => submit("done")}>{editing ? "עדכן" : "הוסף ללוח"} <kbd dir="ltr">Ctrl+Enter</kbd></button>
      </div>
    </EditorDock>
  );
}
