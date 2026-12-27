import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { useMemo } from "react";
import { MathView } from "../math/MathView";
import { choicesOf, partsOf } from "../substitute/byParts";
import { changeIntegral, type Changed } from "../substitute/integral";
import { plainLatex } from "../math/insertEquation";
import { LineBar } from "./LineBar";

const STARTS = ["u=", "t=", "v=", "z=", "y=", "x="];

const shown = ({ lines, notes }: Changed) => ({ latex: `\\begin{array}{l}${lines.map((l) => `\\displaystyle ${l}`).join("\\\\[6pt] ")}\\end{array}`, notes });
interface Props { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string) => void; onClose: () => void }

/** u=x²+1 in an integral: du and the new integral go under it. */
export function ChangeBar({ api, id, onAdd, onClose }: Props) {
  return (
    <LineBar
      api={api}
      id={id}
      title="הצבה באינטגרל"
      label="ההצבה"
      initial=""
      placeholder="u=x^2+1"
      work={(latex, typed) => (/=\s*$|^[^=]*$/.test(typed) ? null : changeIntegral(latex, typed))}
      show={shown}
      hint={<>למשל <bdi dir="ltr">u=x^2+1</bdi>, <bdi dir="ltr">t=√x</bdi>, או הפוך: <bdi dir="ltr">x=2sin t</bdi></>}
      submit="הוסף שורות"
      onAdd={onAdd}
      onClose={onClose}
    >
      {(type) => <div className="row signs" dir="ltr">{STARTS.map((s) => <button key={s} type="button" onClick={() => type(s)}>{s}</button>)}</div>}
    </LineBar>
  );
}

function Choices({ latex, typed, type }: { latex: string; typed: string; type: (text: string) => void }) {
  const list = useMemo(() => choicesOf(latex), [latex]);
  return (
    <div className="row signs" dir="ltr">
      {list.map((c) => <button key={c.typed} type="button" aria-label={c.typed} aria-pressed={typed === c.typed} onClick={() => type(c.typed)}><MathView latex={`u=${c.latex}`} fontSize={14} /></button>)}
    </div>
  );
}
/** Integration by parts: only u is chosen, and the rest is completed. */
export function PartsBar({ api, id, onAdd, onClose }: Props) {
  return (
    <LineBar
      api={api}
      id={id}
      title="אינטגרציה בחלקים"
      label="הבחירה של u"
      initial=""
      placeholder="u=x"
      work={(latex, typed) => (/=\s*$/.test(typed) ? null : partsOf(latex, typed))}
      show={shown}
      hint={<>בוחרים או כותבים את u, והאתר משלים את v'. אפשר לבחור גם בחירה לא טובה, כדי לראות למה היא לא עוזרת</>}
      submit="הוסף שורות"
      onAdd={onAdd}
      onClose={onClose}
    >
      {(type, typed, el) => <Choices latex={plainLatex(el) ?? ""} typed={typed} type={type} />}
    </LineBar>
  );
}
