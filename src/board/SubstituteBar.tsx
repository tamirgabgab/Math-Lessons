import { useEffect, useMemo, useRef, useState } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { plainLatex } from "../math/insertEquation";
import { MathView } from "../math/MathView";
import { readFormula, substitution } from "../substitute/substitute";
import { placeBar } from "./ContextBar";
import { selectedOf } from "./sceneUtils";

/** One line of typing next to an equation: x=3 puts the number in it, and the calculation goes under it. */
export function SubstituteBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (latex: string) => void; onClose: () => void }) {
  const read = () => {
    const s = api.getAppState();
    const el = selectedOf(api.getSceneElements(), s.selectedElementIds);
    return el?.id === id && s.activeTool.type === "selection" ? { el, place: placeBar(s, [el.x, el.y, el.x + el.width, el.y + el.height], ref.current?.offsetWidth ?? 420) } : null;
  };
  const ref = useRef<HTMLFormElement>(null);
  const [view, setView] = useState(read);
  const latex = plainLatex(view?.el) ?? "";
  const letters = useMemo(() => {
    try {
      return readFormula(latex);
    } catch {
      return null;
    }
  }, [latex]);
  const [typed, setTyped] = useState(() => (letters ? `${letters.main}=` : ""));
  const close = useRef(onClose);
  close.current = onClose;

  useEffect(() => {
    const update = () => {
      const next = read();
      if (!next) close.current();
      else setView((old) => (old && old.el === next.el && old.place?.x === next.place?.x && old.place?.y === next.place?.y ? old : next));
    };
    update();
    const off = [api.onChange(update), api.onScrollChange(() => queueMicrotask(update))];
    return () => off.forEach((f) => f());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, id]);

  const result = useMemo(() => {
    if (!latex || !typed.trim() || /=\s*$/.test(typed)) return { line: null, error: null };
    try {
      return { line: substitution(latex, typed), error: null };
    } catch (e) {
      return { line: null, error: e instanceof Error ? e.message : "" };
    }
  }, [latex, typed]);

  if (!view?.place || !letters) return null;
  const add = () => {
    if (!result.line) return;
    onAdd(result.line);
    onClose();
  };
  return (
    <form
      ref={ref}
      className="context-bar substitute-bar"
      aria-label="הצבה"
      style={{ left: view.place.x, top: view.place.y }}
      onSubmit={(e) => { e.preventDefault(); add(); }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <div className="row">
        <input
          autoFocus
          dir="ltr"
          aria-label="מה מציבים"
          placeholder={letters.letters.length > 1 ? letters.letters.slice(0, 2).map((x, i) => `${x}=${i + 2}`).join(", ") : `${letters.main}=3`}
          value={typed}
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button type="submit" disabled={!result.line}>הוסף שורה</button>
        <button type="button" onClick={onClose}>ביטול</button>
      </div>
      {result.line ? <div className="substitute-line" dir="ltr"><MathView latex={result.line} fontSize={17} /></div> : <p className="muted small">{result.error ?? (letters.letters.length > 1 ? `אפשר גם כמה אותיות יחד: ${letters.letters.join(", ")}` : "מספר, שבר, √2, π או ביטוי כמו a+h")}</p>}
    </form>
  );
}
