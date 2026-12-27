import type { ExcalidrawImperativeAPI } from "@excalidraw/excalidraw/types";
import type { ExcalidrawImageElement } from "@excalidraw/excalidraw/element/types";
import { changeIntegral } from "../substitute/integral";
import { LineBar } from "./LineBar";

const STARTS = ["u=", "t=", "v=", "z=", "y=", "x="];

/** u=x²+1 in an integral: du and the new integral go under it. */
export function ChangeBar({ api, id, onAdd, onClose }: { api: ExcalidrawImperativeAPI; id: string; onAdd: (el: ExcalidrawImageElement, typed: string) => void; onClose: () => void }) {
  return (
    <LineBar
      api={api}
      id={id}
      title="הצבה באינטגרל"
      label="ההצבה"
      initial=""
      placeholder="u=x^2+1"
      work={(latex, typed) => (/=\s*$|^[^=]*$/.test(typed) ? null : changeIntegral(latex, typed))}
      show={({ lines, notes }) => ({ latex: `\\begin{array}{l}${lines.map((l) => `\\displaystyle ${l}`).join("\\\\[6pt] ")}\\end{array}`, notes })}
      hint={<>למשל <bdi dir="ltr">u=x^2+1</bdi>, <bdi dir="ltr">t=√x</bdi>, או הפוך: <bdi dir="ltr">x=2sin t</bdi></>}
      submit="הוסף שורות"
      onAdd={onAdd}
      onClose={onClose}
    >
      {(type) => <div className="row signs" dir="ltr">{STARTS.map((s) => <button key={s} type="button" onClick={() => type(s)}>{s}</button>)}</div>}
    </LineBar>
  );
}
