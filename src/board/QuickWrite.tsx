import { useEffect, useRef, useState, type KeyboardEvent as Key } from "react";
import { flushSync } from "react-dom";
import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { MathfieldElement } from "mathlive";
import { cleanLatex } from "../math/EquationEditor";
import { equationDefaults } from "../math/insertEquation";
import { paraDefaults } from "../para/insertParagraph";
import { toast } from "../ui/dialogs";
import { Icon } from "../ui/icons";
import { focusNow } from "../writer/PageField";
import { latinOf } from "../writer/symbols";
import { useUnsaved, type Closed } from "./closed";
import { focusBoard, useBoardChanges } from "./overlay";
import type { Point } from "./placement";
import { LINE, startsEquation } from "./spot";

/**
 * A field at the place that was clicked twice. The first character says what it is: in Hebrew a paragraph, and otherwise an equation.
 * Enter or a click outside puts it on the board, and Esc closes it.
 */
export function QuickWrite({ api, at, onAdd, onMore, onLost, onClose }: {
  api: ExcalidrawImperativeAPI;
  at: Point;
  /** Throws when it can't be drawn. */
  onAdd: (typed: Closed) => void;
  /** The same in the big editor. */
  onMore: (kind: Closed["kind"], typed: Closed | null) => void;
  onLost: (typed: Closed) => void;
  onClose: () => void;
}) {
  const [math, setMath] = useState(false);
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const area = useRef<HTMLTextAreaElement>(null);
  const field = useRef<MathfieldElement>(null);
  useBoardChanges(api);

  const typed = (): Closed | null => {
    const latex = math && field.current ? cleanLatex(field.current) : "";
    if (latex) return { kind: "math", value: { latex, ...equationDefaults() } };
    return !math && text.trim() ? { kind: "para", value: { source: text.trim(), ...paraDefaults() } } : null;
  };
  /** It's on the board, or in the big editor. */
  const kept = useRef(false);
  useUnsaved(() => (kept.current ? null : typed()), onLost);
  const close = () => {
    onClose();
    focusBoard();
  };
  const add = () => {
    const now = typed();
    try {
      if (now) onAdd(now);
    } catch (e) {
      return toast((e as Error).message, "error");
    }
    kept.current = true;
    close();
  };
  /** From the text to an equation, at once, so that no key is lost. */
  const toMath = (keys: string) => {
    flushSync(() => setMath(true));
    const mf = field.current!;
    focusNow(mf);
    for (const key of latinOf(keys)) mf.executeCommand(["typedText", key]);
  };
  const swap = () => {
    if (!math) {
      const only = /^\s*\$([^$]+)\$\s*$/.exec(text)?.[1]; // it was an equation before
      toMath(only ? "" : text);
      if (only) field.current!.setValue(only);
      return setText("");
    }
    const latex = cleanLatex(field.current!);
    field.current!.setValue("");
    flushSync(() => {
      setMath(false);
      setText(latex ? `$${latex}$ ` : "");
    });
    area.current!.focus();
  };
  const onKey = (e: Key) => {
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      e.stopPropagation();
      add();
    } else if (e.ctrlKey || e.metaKey || e.altKey) return;
    else if (!math && !text && startsEquation(e.key)) {
      e.preventDefault();
      toMath(e.key);
    } else if (math && /^[א-ת]$/.test(e.key) && field.current!.mode !== "text") {
      // a Hebrew keyboard: there are no Hebrew letters in an equation
      e.preventDefault();
      e.stopPropagation();
      field.current!.executeCommand(["typedText", latinOf(e.key)]);
    }
  };
  const addRef = useRef(add);
  addRef.current = add;

  useEffect(() => {
    const mf = field.current!;
    mf.mathModeSpace = "\\:";
    area.current!.focus();
    const outside = (e: PointerEvent) => {
      if (e.button === 0 && !box.current!.contains(e.target as Node)) addRef.current();
    };
    window.addEventListener("pointerdown", outside, true);
    return () => window.removeEventListener("pointerdown", outside, true);
  }, []);

  const { scrollX, scrollY, zoom } = api.getAppState();
  const size = (math ? equationDefaults() : paraDefaults()).fontSize * zoom.value;
  return (
    <div ref={box} className={`quick-write ${math ? "math" : ""}`} style={{ left: (at.x + scrollX) * zoom.value, top: (at.y - LINE + scrollY) * zoom.value }} onKeyDownCapture={onKey}>
      <textarea ref={area} hidden={math} dir="rtl" rows={1} aria-label="פסקה או משוואה" placeholder="עברית לפסקה, או נוסחה" style={{ fontSize: size }} value={text} onChange={(e) => setText(e.target.value)} />
      <math-field ref={field} aria-label="משוואה" style={{ fontSize: size, display: math ? undefined : "none" }} />
      <span className="quick-bar" onMouseDown={(e) => e.preventDefault()}>
        <button type="button" onClick={swap} title={math ? "להמשיך כפסקה. מה שנכתב נשאר בה כנוסחה" : "להמשיך כמשוואה"}><Icon name="swap" size={14} /> {math ? "לפסקה" : "למשוואה"}</button>
        <button type="button" onClick={() => { const now = typed(); kept.current = true; onClose(); onMore(math ? "math" : "para", now); }} title="להמשיך בעורך המלא, עם כל הכפתורים"><Icon name="expand" size={14} /> עורך מלא</button>
      </span>
    </div>
  );
}
