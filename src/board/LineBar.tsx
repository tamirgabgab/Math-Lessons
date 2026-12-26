import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement } from "@excalidraw/excalidraw/element/types";
import { plainLatex } from "../math/insertEquation";
import { MathView } from "../math/MathView";
import { ParaView } from "../para/ParaView";
import { placeBar } from "./ContextBar";
import { selectedOf } from "./sceneUtils";

interface Props<T> {
  api: ExcalidrawImperativeAPI;
  id: string;
  /** What the bar is, and what its field is, for a screen reader. */
  title: string;
  label: string;
  initial: string;
  placeholder: string;
  /** The calculation of what was typed. It throws a message for the teacher, and null means that nothing was typed yet. */
  work: (latex: string, typed: string, el: ExcalidrawElement) => T | null;
  /** How the result is shown before it's added. */
  show: (result: T) => { latex: string; notes?: readonly string[] };
  hint: ReactNode;
  /** Buttons above the field. */
  children?: (type: (text: string) => void, typed: string, el: ExcalidrawElement) => ReactNode;
  onAdd: (result: T, el: ExcalidrawElement) => void;
  onClose: () => void;
}

/** One line of typing next to a selected equation, with the result under it. Enter adds it to the board. */
export function LineBar<T>({ api, id, title, label, initial, placeholder, work, show, hint, children, onAdd, onClose }: Props<T>) {
  const ref = useRef<HTMLFormElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const read = () => {
    const s = api.getAppState();
    const el = selectedOf(api.getSceneElements(), s.selectedElementIds);
    return el?.id === id && s.activeTool.type === "selection" ? { el, place: placeBar(s, [el.x, el.y, el.x + el.width, el.y + el.height], ref.current?.offsetWidth ?? 420) } : null;
  };
  const [view, setView] = useState(read);
  const [typed, setTyped] = useState(initial);
  const latex = plainLatex(view?.el) ?? "";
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

  // the keyboard goes back to the board, for Ctrl+Z, unless the bar went on to the next line
  useEffect(() => () => { if (!document.activeElement?.closest(".substitute-bar")) document.querySelector<HTMLElement>(".excalidraw-container")?.focus(); }, []);

  const el = view?.el;
  const done = useMemo((): { result: T | null; error: string | null } => {
    if (!el || !latex || !typed.trim()) return { result: null, error: null };
    try {
      return { result: work(latex, typed, el), error: null };
    } catch (e) {
      return { result: null, error: e instanceof Error ? e.message : "" };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latex, typed, el]);

  if (!view?.place || !el) return null;
  const shown = done.result === null ? null : show(done.result);
  const type = (text: string) => {
    setTyped(text);
    requestAnimationFrame(() => {
      field.current?.focus();
      field.current?.setSelectionRange(text.length, text.length);
    });
  };
  return (
    <form
      ref={ref}
      className="context-bar substitute-bar"
      aria-label={title}
      style={{ left: view.place.x, top: view.place.y }}
      onSubmit={(e) => {
        e.preventDefault();
        if (done.result !== null) onAdd(done.result, el);
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      {children?.(type, typed, el)}
      <div className="row">
        <input
          ref={field}
          autoFocus
          dir="ltr"
          aria-label={label}
          placeholder={placeholder}
          value={typed}
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          onChange={(e) => setTyped(e.target.value)}
        />
        <button type="submit" disabled={done.result === null}>הוסף שורה</button>
        <button type="button" onClick={onClose}>ביטול</button>
      </div>
      {shown ? <div className="substitute-line" dir="ltr"><MathView latex={shown.latex} fontSize={17} /></div> : <p className="muted small">{done.error ? <ParaView source={done.error} fontSize={13} /> : hint}</p>}
      {shown?.notes?.map((n) => <p key={n} className="line-note small"><ParaView source={n} fontSize={13} /></p>)}
    </form>
  );
}
