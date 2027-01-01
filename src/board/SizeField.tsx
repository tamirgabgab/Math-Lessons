import { useLayoutEffect, useRef, type ReactNode } from "react";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import { seenAt } from "./overlay";
import type { Point } from "./placement";

/** A small field over the board, at the place that is written on. What was typed stays however it's closed. */
export function SizeField({ api, at, text, name, placeholder, onSave, onDone, children }: {
  api: ExcalidrawImperativeAPI; at: Point; text: string; name: string; placeholder: string;
  onSave: (text: string) => void; onDone: () => void;
  /** More buttons. */
  children?: ReactNode;
}) {
  const field = useRef<HTMLInputElement>(null);
  const save = () => void (field.current && onSave(field.current.value));
  const latest = useRef(save);
  latest.current = save;
  // without the focus it was saved already
  useLayoutEffect(() => () => void (field.current === document.activeElement && latest.current()), []);
  const { x, y } = seenAt(api, at);
  return (
    <span className="size-field" style={{ left: x, top: y }}>
      <input
        ref={field} dir="ltr" autoFocus defaultValue={text} spellCheck={false} autoComplete="off" aria-label={name} placeholder={placeholder}
        onFocus={(e) => e.target.select()} onBlur={save}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key !== "Enter") return;
          e.preventDefault();
          save();
          onDone();
        }}
      />
      {children}
    </span>
  );
}
