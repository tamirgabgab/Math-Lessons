import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawElement, ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { operate, type Outcome } from "../both/operate";
import { getMathData } from "../math/insertEquation";
import { LineBar } from "./LineBar";
import type { Numbered } from "./numbers";

/** What the small buttons write. The first four wait for an expression after them. */
const SIGNS: [string, string, string][] = [
  ["+", "+", "חיבור"], ["−", "-", "חיסור"], ["·", "·", "כפל"], [":", ":", "חילוק"],
  ["( )²", "^2", "העלאה בריבוע"], ["√", "√", "שורש"], ["ln", "ln", "לוגריתם טבעי"], ["eˣ", "e^", "e בחזקת כל אגף"], ["d/dx", "d/dx", "נגזרת של שני האגפים"], ["∫", "∫", "אינטגרל של שני האגפים"], ["∫ₐᵇ", "∫_0^", "אינטגרל עם גבולות. אחרי פסיק אפשר לכתוב תנאי התחלה"],
  ["dy | dx", "הפרדה", "הפרדת משתנים"], ["y =", "בידוד", "בידוד הפונקציה אחרי האינטגרל"],
];

/** `(1)-2(2)` needs the other numbered equations too. */
export const operateOn = (latex: string, typed: string, el: ExcalidrawElement, numbers: ReadonlyMap<number, Numbered>): Outcome =>
  operate(latex, typed, new Map([...numbers].map(([n, x]) => [n, x.latex])), getMathData(el)?.number);

/** +3 on both sides: it's written beside the equation, and the tidied line goes under it. */
export function OperateBar({ api, id, numbers, onAdd, onClear, onClose }: {
  api: ExcalidrawImperativeAPI;
  id: string;
  numbers: ReadonlyMap<number, Numbered>;
  onAdd: (el: ExcalidrawImageElement, typed: string) => void;
  /** Takes away the operation that is written beside the equation. */
  onClear: (el: ExcalidrawImageElement) => void;
  onClose: () => void;
}) {
  const list = [...numbers.keys()];
  return (
    <LineBar<Outcome>
      api={api}
      id={id}
      title="פעולה על שני האגפים"
      label="הפעולה על שני האגפים"
      initial=""
      placeholder="+3"
      work={(latex, typed, el) => (/^\s*(?:[+\-−·*:/÷]|∫_0\^)\s*$/.test(typed) ? null : operateOn(latex, typed, el, numbers))}
      show={(out) => ({ latex: out.from ? `${out.from.replace(/:/g, "{:}")}{:}\\quad ${out.next}` : out.next, notes: out.notes })}
      hint={list.length > 1 ? <>למשל <bdi dir="ltr">+3x</bdi>, <bdi dir="ltr">:2</bdi> או ln. אפשר גם לחבר משוואות ממוספרות: <bdi dir="ltr">({list[0]})-2({list[1]})</bdi></> : <>למשל <bdi dir="ltr">+3</bdi>, <bdi dir="ltr">-2x</bdi>, <bdi dir="ltr">:2</bdi>, <bdi dir="ltr">^2</bdi> או ln. באי־שוויון עם אות: <bdi dir="ltr">:a, a&gt;0</bdi></>}
      onAdd={onAdd}
      onClose={onClose}
    >
      {(type, typed, el) => (
        <div className="row signs" dir="ltr">
          {SIGNS.map(([face, text, name]) => <button key={text} type="button" title={name} aria-label={name} onClick={() => type(text)}>{face}</button>)}
          {list.slice(-6).map((n) => <button key={n} type="button" title={`משוואה (${n})`} onClick={() => type(`${typed}(${n})`)}>({n})</button>)}
          {getMathData(el)?.mark && <button type="button" className="end" title="מוחק את הפעולה שכתובה ליד המשוואה" onClick={() => onClear(el as ExcalidrawImageElement)}>מחק סימון</button>}
        </div>
      )}
    </LineBar>
  );
}
