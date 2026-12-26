import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { MathView } from "../../math/MathView";
import { Icon } from "../../ui/icons";
import { calculate, lineOf, shorter, type Result } from "../calc";

/** What each button writes. A caret stands where the cursor goes, and "" is a button of its own. */
const KEYS: [label: string, text: string, title?: string][] = [
  ["sin", "sin(‸)"], ["cos", "cos(‸)"], ["tan", "tan(‸)"], ["7", "7"], ["8", "8"], ["9", "9"], ["÷", "÷", "חילוק, או שבר"], ["⌫", "", "מחק תו"],
  ["sin⁻¹", "asin(‸)", "הזווית שהסינוס שלה ידוע"], ["cos⁻¹", "acos(‸)", "הזווית שהקוסינוס שלה ידוע"], ["tan⁻¹", "atan(‸)", "הזווית שהטנגנס שלה ידוע"], ["4", "4"], ["5", "5"], ["6", "6"], ["×", "×"], ["C", "", "נקה את השורה"],
  ["ln", "ln(‸)"], ["log", "log(‸)", "בסיס 10. לבסיס אחר: log2(8)"], ["e", "e"], ["1", "1"], ["2", "2"], ["3", "3"], ["−", "-"], ["(", "("],
  ["√", "√(‸)", "שורש ריבועי"], ["xʸ", "^", "חזקה"], ["n!", "!", "עצרת"], ["0", "0"], [".", "."], ["π", "π"], ["+", "+"], [")", ")"],
  ["nCr", "C", "מקדם בינומי: 10C3"], ["|x|", "|‸|", "ערך מוחלט"], ["x²", "^2", "בריבוע"], ["Ans", "Ans", "התשובה הקודמת"],
];

interface Line { typed: string; degrees: boolean; result: Result }

// one calculator for the whole visit: closing it, or going to another page, loses nothing
const kept = { typed: "", degrees: true, history: [] as Line[], place: null as { x: number; y: number } | null };

/** The floating calculator. It stays open over the board, also while presenting. */
export function Calculator({ onInsert, onClose }: { onInsert: (latex: string) => void; onClose: () => void }) {
  const [typed, setTyped] = useState(kept.typed);
  const [degrees, setDegrees] = useState(kept.degrees);
  const [history, setHistory] = useState(kept.history);
  const [place, setPlace] = useState(kept.place);
  const [asked, setAsked] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  /** Where the cursor goes after a button wrote something. */
  const caret = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.focus();
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });
  Object.assign(kept, { typed, degrees, history, place });

  const ans = history[0]?.result.value ?? null;
  let result: Result | null = null;
  let error = "";
  try {
    result = calculate(typed, degrees, ans);
  } catch (e) {
    error = e instanceof Error ? e.message : "";
  }

  // the window stays inside the board when the board gets smaller
  useEffect(() => {
    const parent = box.current?.offsetParent;
    if (!parent) return;
    const fit = () => setPlace((p) => p && inside(p.x, p.y));
    const o = new ResizeObserver(fit);
    o.observe(parent);
    return () => o.disconnect();
  }, []);
  const inside = (x: number, y: number) => {
    const el = box.current;
    const parent = el?.offsetParent;
    if (!el || !parent) return { x, y };
    return { x: Math.max(4, Math.min(parent.clientWidth - el.offsetWidth - 4, x)), y: Math.max(4, Math.min(parent.clientHeight - el.offsetHeight - 4, y)) };
  };

  const write = (text: string) => {
    const el = input.current;
    const [from, to] = [el?.selectionStart ?? typed.length, el?.selectionEnd ?? typed.length];
    const chosen = typed.slice(from, to);
    const at = text.indexOf("‸");
    const added = at < 0 ? text : text.replace("‸", chosen);
    // after an answer, an operation goes on from it
    const start = typed === "" && ans && /^[+×÷^!]/.test(added) ? "Ans" : typed.slice(0, from);
    setTyped(start + added + typed.slice(to));
    setAsked(false);
    const cursor = start.length + (at < 0 || chosen ? added.length : at);
    caret.current = cursor;
  };
  const press = (label: string, text: string) => {
    if (text) return write(text);
    if (label === "C") setTyped("");
    else {
      const el = input.current;
      const [from, to] = [el?.selectionStart ?? typed.length, el?.selectionEnd ?? typed.length];
      const start = from === to ? Math.max(0, from - 1) : from;
      setTyped(typed.slice(0, start) + typed.slice(to));
      caret.current = start;
    }
    setAsked(false);
    input.current?.focus();
  };
  const equals = () => {
    setAsked(true);
    if (!result) return;
    setHistory([{ typed, degrees, result }, ...history].slice(0, 8));
    setTyped("");
    setAsked(false);
  };
  const shown = result ?? (typed.trim() ? null : (history[0]?.result ?? null));

  return (
    <div
      ref={box}
      className="calculator"
      role="dialog"
      aria-label="מחשבון"
      dir="rtl"
      style={place ? { left: place.x, top: place.y } : undefined}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }}
    >
      <header
        onPointerDown={(e) => {
          if ((e.target as Element).closest("button")) return;
          const [r, p] = [box.current!.getBoundingClientRect(), box.current!.offsetParent!.getBoundingClientRect()];
          drag.current = { dx: e.clientX - r.left + p.left, dy: e.clientY - r.top + p.top };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => drag.current && setPlace(inside(e.clientX - drag.current.dx, e.clientY - drag.current.dy))}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <h2>מחשבון</h2>
        <div className="seg" role="group" aria-label="יחידת הזווית">
          <button className={degrees ? "on" : ""} aria-pressed={degrees} onClick={() => setDegrees(true)}>מעלות</button>
          <button className={degrees ? "" : "on"} aria-pressed={!degrees} onClick={() => setDegrees(false)}>רדיאנים</button>
        </div>
        <button className="icon-btn small" onClick={onClose} title="סגור (Esc)" aria-label="סגור את המחשבון"><Icon name="close" size={16} /></button>
      </header>
      {history.length > 0 && (
        <ul className="calc-history" aria-label="חישובים קודמים">
          {history.slice(0, 5).reverse().map((h, i) => (
            <li key={`${history.length}.${i}`}>
              <button dir="ltr" title="מחזיר את התרגיל לשורה" onClick={() => { setTyped(h.typed); setDegrees(h.degrees); input.current?.focus(); }}><MathView latex={lineOf(shorter(h.result), true)} fontSize={13} /></button>
              <button className="icon-btn small" title="מוסיף את השורה ללוח" aria-label="הוסף את החישוב ללוח" onClick={() => onInsert(lineOf(shorter(h.result), true))}><Icon name="plus" size={14} /></button>
            </li>
          ))}
        </ul>
      )}
      <input
        ref={input}
        autoFocus
        dir="ltr"
        className="calc-input"
        aria-label="תרגיל לחישוב"
        placeholder="2sqrt(3)+sin(30)"
        autoComplete="off"
        spellCheck={false}
        value={typed}
        onChange={(e) => { setTyped(e.target.value); setAsked(false); }}
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== "=") return;
          e.preventDefault();
          equals();
        }}
      />
      <div className="calc-result" dir="ltr" aria-live="polite">
        {shown ? <MathView latex={lineOf(shown, true)} fontSize={18} /> : <p dir="rtl" className={asked ? "tool-warning" : "muted small"}>{typed.trim() && (asked || !/חסר/.test(error)) ? error : "\u00a0"}</p>}
      </div>
      <div className="calc-keys" dir="ltr" onPointerDown={(e) => e.preventDefault()}>
        {KEYS.map(([label, text, title]) => <button key={label} type="button" className={/^[\d.]$/.test(label) ? "digit" : ""} title={title} aria-label={title ? `${label} ${title}` : label} onClick={() => press(label, text)}>{label}</button>)}
        <button type="button" className="equals" title="חשב (Enter)" onClick={equals}>=</button>
      </div>
      <footer>
        <button className="btn small primary" disabled={!shown} onClick={() => shown && onInsert(lineOf(shorter(shown), true))} title="התרגיל והתשובה, כשורה אחת">הוסף ללוח</button>
        <button className="btn small" disabled={!shown} onClick={() => shown && onInsert(lineOf(shorter(shown), false))}>רק את התשובה</button>
      </footer>
    </div>
  );
}
